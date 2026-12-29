package io.taskmigo.ticket.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.eav.schema.application.EavSchemaService;
import io.taskmigo.eav.schema.application.EavSchemaVersionInfo;
import io.taskmigo.eav.schema.domain.EavSchemaStatus;
import io.taskmigo.eav.value.application.EavInstancePatchResult;
import io.taskmigo.eav.value.application.EavInstanceService;
import io.taskmigo.eav.value.application.EavInstanceView;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.ticket.application.api.TicketInfo;
import io.taskmigo.ticket.application.api.TicketPatch;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.domain.Ticket;
import io.taskmigo.ticket.type.application.TicketTypeRepository;
import io.taskmigo.ticket.type.application.api.TicketTypeException;
import io.taskmigo.ticket.type.domain.TicketType;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates Ticket common fields with generic EAV instances pinned to immutable historical schemas.
@Transactional
public class TicketServiceImpl implements TicketService {

    static final String AUDIT_ENTITY_TYPE = "ticket";
    static final String CUSTOM_FIELD_PREFIX = "customFields.";

    private final TicketTypeRepository ticketTypes;
    private final EavSchemaService schemas;
    private final EavInstanceService instances;
    private final TicketRepository tickets;
    private final TicketQueryRepository queries;
    private final AuditRecorder audits;
    private final WorkOwnershipService ownership;
    private final Clock clock;

    public TicketServiceImpl(
        TicketTypeRepository ticketTypes,
        EavSchemaService schemas,
        EavInstanceService instances,
        TicketRepository tickets,
        TicketQueryRepository queries,
        AuditRecorder audits,
        WorkOwnershipService ownership,
        Clock clock
    ) {
        this.ticketTypes = Objects.requireNonNull(ticketTypes);
        this.schemas = Objects.requireNonNull(schemas);
        this.instances = Objects.requireNonNull(instances);
        this.tickets = Objects.requireNonNull(tickets);
        this.queries = Objects.requireNonNull(queries);
        this.audits = Objects.requireNonNull(audits);
        this.ownership = Objects.requireNonNull(ownership);
        this.clock = Objects.requireNonNull(clock);
    }

    @Override
    public UUID create(
        OwnershipContext owner,
        UUID ticketTypeId,
        String title,
        String status,
        Map<String, ?> customFields,
        UUID actorId,
        @Nullable UUID expectedTemplateVersionId
    ) {
        Objects.requireNonNull(ticketTypeId);
        Objects.requireNonNull(customFields);
        Objects.requireNonNull(actorId);
        requireNonBlank(title, "Ticket title");
        requireNonBlank(status, "Ticket status");

        this.ownership.requireWritable(owner);
        TicketType type = this.ticketTypes
            .lockForCreation(owner.organizationId(), ticketTypeId)
            .orElseThrow(() -> new TicketTypeException(DomainFailureType.NOT_FOUND, "Unknown Ticket Type"));
        if (!type.isCreationEligible()) {
            throw new TicketTypeException(DomainFailureType.CONFLICT, "Retired Ticket Types cannot create new Tickets");
        }
        EavSchemaVersionInfo current = this.schemas
            .current(type.schemaDefinitionId())
            .orElseThrow(() -> new IllegalStateException("Ticket Type has no current published template"));
        if (current.status() != EavSchemaStatus.PUBLISHED) {
            throw new IllegalStateException("Ticket Type current template must be published");
        }

        if (expectedTemplateVersionId != null && !expectedTemplateVersionId.equals(current.id())) {
            throw new TicketTypeException(
                DomainFailureType.CONFLICT,
                "Ticket template has changed; reload the current schema"
            );
        }
        EavInstanceView instance = this.instances.create(type.schemaDefinitionId(), current.id(), customFields);
        requireOwnedInstance(type, instance);
        if (!instance.schemaVersionId().equals(current.id())) {
            throw new IllegalStateException("EAV instance was not pinned to the validated template version");
        }

        UUID id = UUID.randomUUID();
        this.tickets.save(
            Ticket.create(id, type.organizationId(), type.id(), instance.id(), title, status, actorId, this.now())
        );
        this.audits.record(AUDIT_ENTITY_TYPE, id, AuditOperation.CREATE, () ->
            creationChanges(type.id(), instance, title, status)
        );
        return id;
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<TicketInfo> list(
        OwnershipContext owner,
        int page,
        int perPage,
        @Nullable UUID ticketTypeId,
        ListQuerySpec<TicketInfo> query,
        ObjectAuthorizationPredicate<TicketInfo> authorization
    ) {
        Objects.requireNonNull(query);
        Objects.requireNonNull(authorization);
        OffsetPage<Ticket> result = this.queries.list(
            owner.organizationId(),
            page,
            perPage,
            ticketTypeId,
            query,
            authorization
        );
        return new OffsetPage<>(
            this.toInfos(owner.organizationId(), result.items()),
            result.totalItems(),
            result.totalPages()
        );
    }

    /// Loads Types and instances for the whole page at once so statements do not grow with the page size.
    private List<TicketInfo> toInfos(UUID organizationId, List<Ticket> page) {
        if (page.isEmpty()) {
            return List.of();
        }
        Map<UUID, TicketType> types = this.ticketTypes
            .findAllById(organizationId, page.stream().map(Ticket::ticketTypeId).distinct().toList())
            .stream()
            .collect(Collectors.toMap(TicketType::id, Function.identity()));
        Map<UUID, EavInstanceView> views = this.instances.getAll(page.stream().map(Ticket::schemaInstanceId).toList());
        return page
            .stream()
            .map(ticket -> {
                TicketType type = types.get(ticket.ticketTypeId());
                if (type == null) {
                    throw new IllegalArgumentException("Unknown Ticket Type");
                }
                EavInstanceView instance = Objects.requireNonNull(views.get(ticket.schemaInstanceId()));
                requireOwnedInstance(type, instance);
                return toInfo(ticket, instance);
            })
            .toList();
    }

    @Transactional(readOnly = true)
    @Override
    public TicketInfo read(
        OwnershipContext owner,
        UUID ticketId,
        ObjectAuthorizationPredicate<TicketInfo> authorization,
        QueryFieldContext context
    ) {
        Ticket ticket = this.requireAuthorized(owner, ticketId, authorization, context);
        TicketType type = this.requireType(ticket);
        EavInstanceView instance = this.instances.get(ticket.schemaInstanceId());
        requireOwnedInstance(type, instance);
        return toInfo(ticket, instance);
    }

    @Transactional(readOnly = true)
    @Override
    public void requireHistoryAccess(
        OwnershipContext owner,
        UUID ticketId,
        ObjectAuthorizationPredicate<TicketInfo> historyAuthorization,
        QueryFieldContext context
    ) {
        this.requireAuthorized(owner, ticketId, historyAuthorization, context);
    }

    @Override
    public TicketInfo update(
        OwnershipContext owner,
        UUID ticketId,
        TicketPatch patch,
        ObjectAuthorizationPredicate<TicketInfo> authorization,
        QueryFieldContext context
    ) {
        Objects.requireNonNull(patch);
        this.ownership.requireWritable(owner);
        Ticket ticket = this.requireAuthorized(owner, ticketId, authorization, context);
        TicketType type = this.requireType(ticket);

        String title = patch.title() == null ? ticket.title() : patch.title();
        String status = patch.status() == null ? ticket.status() : patch.status();
        requireNonBlank(title, "Ticket title");
        requireNonBlank(status, "Ticket status");

        EavInstanceView before = this.instances.get(ticket.schemaInstanceId());
        EavInstancePatchResult result = patch.customFields().isEmpty()
            ? new EavInstancePatchResult(before, false)
            : this.instances.patch(ticket.schemaInstanceId(), patch.customFields());
        EavInstanceView instance = result.instance();
        requireOwnedInstance(type, instance);
        if (!result.changed() && ticket.title().equals(title) && ticket.status().equals(status)) {
            return toInfo(ticket, instance);
        }

        Instant now = this.now();
        Instant updatedAt = now.isAfter(ticket.updatedAt()) ? now : ticket.updatedAt().plusMillis(1);
        Ticket updated = ticket.updateCommonFields(title, status, updatedAt);
        this.tickets.save(updated);
        this.audits.record(AUDIT_ENTITY_TYPE, ticketId, AuditOperation.UPDATE, () ->
            updateChanges(ticket, updated, before, instance)
        );
        return toInfo(updated, instance);
    }

    /// Creation records the original Type and Template plus every initial value; absent values are omitted.
    private static List<AuditChange> creationChanges(
        UUID ticketTypeId,
        EavInstanceView instance,
        String title,
        String status
    ) {
        AuditChanges changes = AuditChanges.builder()
            .changed("ticketTypeId", null, ticketTypeId.toString())
            .changed("templateVersionId", null, instance.schemaVersionId().toString())
            .changed("title", null, title)
            .changed("status", null, status);
        instance
            .values()
            .entrySet()
            .stream()
            .sorted(Map.Entry.comparingByKey())
            .forEach(entry -> changes.changed(CUSTOM_FIELD_PREFIX + entry.getKey(), null, entry.getValue()));
        return changes.build();
    }

    /// Update records only effective changes; an absent value (null) is distinct from "", 0 and false.
    private static List<AuditChange> updateChanges(
        Ticket before,
        Ticket after,
        EavInstanceView beforeInstance,
        EavInstanceView afterInstance
    ) {
        AuditChanges changes = AuditChanges.builder()
            .changed("title", before.title(), after.title())
            .changed("status", before.status(), after.status());
        List<String> keys = new ArrayList<>(beforeInstance.values().keySet());
        afterInstance
            .values()
            .keySet()
            .stream()
            .filter(key -> !keys.contains(key))
            .forEach(keys::add);
        keys.sort(String::compareTo);
        for (String key : keys) {
            changes.changed(
                CUSTOM_FIELD_PREFIX + key,
                beforeInstance.values().get(key),
                afterInstance.values().get(key)
            );
        }
        return changes.build();
    }

    private Ticket requireAuthorized(
        OwnershipContext owner,
        UUID ticketId,
        ObjectAuthorizationPredicate<TicketInfo> authorization,
        QueryFieldContext context
    ) {
        Objects.requireNonNull(ticketId);
        Objects.requireNonNull(authorization);
        Objects.requireNonNull(context);
        return this.queries
            .findAuthorized(owner.organizationId(), ticketId, authorization, context)
            .orElseThrow(() -> new IllegalArgumentException("Unknown or unauthorized Ticket"));
    }

    private TicketType requireType(Ticket ticket) {
        return this.ticketTypes
            .findById(ticket.organizationId(), ticket.ticketTypeId())
            .orElseThrow(() -> new IllegalArgumentException("Unknown Ticket Type"));
    }

    private static void requireOwnedInstance(TicketType type, EavInstanceView instance) {
        if (!instance.schemaDefinitionId().equals(type.schemaDefinitionId())) {
            throw new IllegalStateException("Ticket schema instance does not belong to its Ticket Type");
        }
    }

    private static TicketInfo toInfo(Ticket ticket, EavInstanceView instance) {
        return new TicketInfo(
            ticket.id(),
            ticket.ticketTypeId(),
            instance.schemaVersionId(),
            ticket.title(),
            ticket.status(),
            ticket.createdBy(),
            ticket.createdAt(),
            ticket.updatedAt(),
            instance.values()
        );
    }

    private Instant now() {
        return this.clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }

    private static void requireNonBlank(String value, String label) {
        Objects.requireNonNull(value);
        if (value.isBlank()) {
            throw new IllegalArgumentException(label + " must not be blank");
        }
    }
}
