package io.taskmigo.ticket.type.application;

import io.taskmigo.eav.schema.application.EavFieldSpec;
import io.taskmigo.eav.schema.application.EavSchemaService;
import io.taskmigo.eav.schema.application.EavSchemaVersionInfo;
import io.taskmigo.eav.schema.domain.EavSchemaStatus;
import io.taskmigo.eav.schema.domain.LocalizedLabel;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.field.application.TicketFieldMappings;
import io.taskmigo.ticket.field.application.TicketFieldRegistry;
import io.taskmigo.ticket.field.application.api.TicketFieldException;
import io.taskmigo.ticket.field.application.api.TicketFieldStatus;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import io.taskmigo.ticket.type.application.api.TicketFieldInfo;
import io.taskmigo.ticket.type.application.api.TicketFieldSpec;
import io.taskmigo.ticket.type.application.api.TicketTemplateInfo;
import io.taskmigo.ticket.type.application.api.TicketTemplateStatus;
import io.taskmigo.ticket.type.application.api.TicketTypeException;
import io.taskmigo.ticket.type.application.api.TicketTypeInfo;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.ticket.type.domain.OklchColor;
import io.taskmigo.ticket.type.domain.TicketType;
import io.taskmigo.ticket.type.domain.TicketTypeIcon;
import io.taskmigo.ticket.type.domain.TicketTypeStatus;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates Ticket Type metadata with a dedicated generic EAV schema definition.
@Transactional
public class TicketTypeServiceImpl implements TicketTypeService {

    private final TicketTypeRepository ticketTypes;
    private final EavSchemaService schemas;
    private final TicketFieldRegistry fields;
    private final EnumOptionIdentity optionIdentity;
    private final WorkOwnershipService ownership;
    private final Clock clock;

    public TicketTypeServiceImpl(
        TicketTypeRepository ticketTypes,
        EavSchemaService schemas,
        TicketFieldRegistry fields,
        WorkOwnershipService ownership,
        Clock clock
    ) {
        this.ticketTypes = Objects.requireNonNull(ticketTypes);
        this.schemas = Objects.requireNonNull(schemas);
        this.fields = Objects.requireNonNull(fields);
        this.optionIdentity = new EnumOptionIdentity(schemas);
        this.ownership = Objects.requireNonNull(ownership);
        this.clock = Objects.requireNonNull(clock);
    }

    @Override
    public TicketTypeInfo create(OwnershipContext owner, String key, String name, List<TicketFieldSpec> fields) {
        return this.create(owner, key, name, fields, OklchColor.NEUTRAL, null);
    }

    @Override
    public TicketTypeInfo create(
        OwnershipContext owner,
        String key,
        String name,
        List<TicketFieldSpec> fields,
        OklchColor color,
        @Nullable TicketTypeIcon icon
    ) {
        Objects.requireNonNull(color);
        this.ownership.requireWritable(owner);
        String normalizedKey = requireNonBlank(key, "Ticket Type key");
        String normalizedName = requireNonBlank(name, "Ticket Type name");
        if (this.ticketTypes.existsByKey(owner.organizationId(), normalizedKey)) {
            throw new TicketTypeException(
                DomainFailureType.CONFLICT,
                "Ticket Type key already exists: " + normalizedKey
            );
        }

        UUID id = UUID.randomUUID();
        UUID schemaDefinitionId = this.schemas.createDefinition("ticket-type:" + id, normalizedName);
        TicketType type = TicketType.active(
            id,
            owner.organizationId(),
            normalizedKey,
            normalizedName,
            schemaDefinitionId,
            this.now(),
            color,
            icon
        );
        this.activate(type, fields);
        this.ticketTypes.save(type);
        return this.toInfo(type);
    }

    @Transactional(readOnly = true)
    @Override
    public TicketTypeInfo get(OwnershipContext owner, UUID id) {
        return this.toInfo(this.requireType(owner, id));
    }

    @Transactional(readOnly = true)
    @Override
    public List<TicketTypeInfo> list(OwnershipContext owner) {
        List<TicketType> types = this.ticketTypes.findAll(owner.organizationId());
        Map<UUID, EavSchemaVersionInfo> current = this.schemas
            .currentVersions(types.stream().map(TicketType::schemaDefinitionId).toList())
            .stream()
            .collect(Collectors.toMap(EavSchemaVersionInfo::definitionId, Function.identity()));
        return types
            .stream()
            .sorted(Comparator.comparing(TicketType::key))
            .map(type -> {
                EavSchemaVersionInfo template = current.get(type.schemaDefinitionId());
                if (template == null) {
                    throw new IllegalStateException("Ticket Type has no active template");
                }
                return toInfo(type, template);
            })
            .toList();
    }

    @Override
    public TicketTypeInfo update(
        OwnershipContext owner,
        UUID id,
        @Nullable String name,
        @Nullable TicketTypeStatus status
    ) {
        return this.update(owner, id, name, status, null, null);
    }

    @Override
    public TicketTypeInfo update(
        OwnershipContext owner,
        UUID id,
        @Nullable String name,
        @Nullable TicketTypeStatus status,
        @Nullable OklchColor color,
        @Nullable TicketTypeIcon icon
    ) {
        TicketType current = this.lockType(owner, id);
        TicketType updated = current.update(
            name == null ? current.name() : requireNonBlank(name, "Ticket Type name"),
            status == null ? current.status() : status,
            this.now(),
            Objects.requireNonNullElse(color, current.color()),
            icon
        );
        this.ticketTypes.save(updated);
        return this.toInfo(updated);
    }

    @Override
    public TicketTemplateInfo createTemplate(
        OwnershipContext owner,
        UUID ticketTypeId,
        UUID expectedTemplateVersionId,
        List<TicketFieldSpec> fields
    ) {
        TicketType type = this.lockType(owner, ticketTypeId);
        EavSchemaVersionInfo current = this.requireCurrent(type);
        if (!current.id().equals(expectedTemplateVersionId)) {
            throw new TicketTypeException(
                DomainFailureType.CONFLICT,
                "Ticket template has changed; reload the current schema"
            );
        }
        return this.activate(type, fields);
    }

    private TicketTemplateInfo activate(TicketType type, List<TicketFieldSpec> fields) {
        var previous = this.schemas.current(type.schemaDefinitionId());
        Map<UUID, EavFieldSpec> base = previous
            .stream()
            .flatMap(version -> version.fields().stream())
            .collect(Collectors.toMap(EavFieldSpec::fieldId, Function.identity()));
        List<EavFieldSpec> resolved = List.copyOf(Objects.requireNonNull(fields))
            .stream()
            .sorted(Comparator.comparing(TicketFieldSpec::fieldId))
            .map(field -> this.toEavField(type.organizationId(), field, base.get(field.fieldId())))
            .toList();
        EavSchemaVersionInfo draft = this.schemas.createDraft(type.schemaDefinitionId());
        this.schemas.replaceDraftFields(type.schemaDefinitionId(), draft.id(), resolved);
        EavSchemaVersionInfo activated = this.schemas.publish(type.schemaDefinitionId(), draft.id());
        previous.ifPresent(version -> this.schemas.retire(type.schemaDefinitionId(), version.id()));
        return toTemplateInfo(activated);
    }

    @Transactional(readOnly = true)
    @Override
    public List<TicketTemplateInfo> listTemplates(OwnershipContext owner, UUID ticketTypeId) {
        TicketType type = this.requireType(owner, ticketTypeId);
        return this.schemas
            .listVersions(type.schemaDefinitionId())
            .stream()
            .map(TicketTypeServiceImpl::toTemplateInfo)
            .toList();
    }

    @Transactional(readOnly = true)
    @Override
    public TicketTemplateInfo getTemplate(OwnershipContext owner, UUID ticketTypeId, UUID versionId) {
        TicketType type = this.requireType(owner, ticketTypeId);
        return toTemplateInfo(this.schemas.version(type.schemaDefinitionId(), Objects.requireNonNull(versionId)));
    }

    private EavSchemaVersionInfo requireCurrent(TicketType type) {
        return this.schemas
            .current(type.schemaDefinitionId())
            .orElseThrow(() -> new IllegalStateException("Ticket Type has no active template"));
    }

    private TicketType lockType(OwnershipContext owner, UUID id) {
        this.ownership.requireWritable(owner);
        return this.ticketTypes
            .lockById(owner.organizationId(), id)
            .orElseThrow(() -> new TicketTypeException(DomainFailureType.NOT_FOUND, "Unknown Ticket Type"));
    }

    private TicketType requireType(OwnershipContext owner, UUID id) {
        Objects.requireNonNull(id);
        return this.ticketTypes
            .findById(owner.organizationId(), id)
            .orElseThrow(() -> new TicketTypeException(DomainFailureType.NOT_FOUND, "Unknown Ticket Type"));
    }

    private Instant now() {
        return this.clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }

    private EavFieldSpec toEavField(UUID organizationId, TicketFieldSpec field, @Nullable EavFieldSpec base) {
        // The registry lock also serializes activations that publish option keys of the same field.
        TicketFieldRegistry.Entry entry = this.requireActiveField(organizationId, field.fieldId());
        Map<String, Object> constraints =
            entry.dataType() == TicketFieldType.ENUM
                ? this.optionIdentity.resolve(entry, field.constraints(), base)
                : field.constraints();
        return new EavFieldSpec(
            entry.id(),
            entry.key(),
            field.labels() == null ? entry.labels() : LocalizedLabel.entered(field.labels()),
            TicketFieldMappings.toEavType(entry.dataType()),
            field.required(),
            constraints
        );
    }

    private TicketFieldRegistry.Entry requireActiveField(UUID organizationId, UUID fieldId) {
        TicketFieldRegistry.Entry entry = this.fields
            .lockById(organizationId, fieldId)
            .orElseThrow(() ->
                new TicketFieldException(DomainFailureType.NOT_FOUND, "Unknown Ticket field: " + fieldId)
            );
        if (entry.status() != TicketFieldStatus.ACTIVE) {
            throw new TicketFieldException(
                DomainFailureType.CONFLICT,
                "Archived Ticket field cannot be attached or published: " + entry.key()
            );
        }
        return entry;
    }

    private TicketTypeInfo toInfo(TicketType type) {
        return toInfo(type, this.requireCurrent(type));
    }

    private static TicketTypeInfo toInfo(TicketType type, EavSchemaVersionInfo template) {
        return new TicketTypeInfo(
            type.id(),
            type.key(),
            type.name(),
            type.status(),
            type.color(),
            type.icon(),
            type.createdAt(),
            type.updatedAt(),
            toTemplateInfo(template)
        );
    }

    private static TicketTemplateInfo toTemplateInfo(EavSchemaVersionInfo template) {
        return new TicketTemplateInfo(
            template.id(),
            template.version(),
            toTemplateStatus(template.status()),
            template.fields().stream().map(TicketTypeServiceImpl::toFieldInfo).toList(),
            template.publishedAt().orElseThrow(),
            template.retiredAt()
        );
    }

    private static TicketFieldInfo toFieldInfo(EavFieldSpec field) {
        return new TicketFieldInfo(
            field.fieldId(),
            field.key(),
            field.labels().values(),
            TicketFieldMappings.fromEavType(field.dataType()),
            field.required(),
            field.constraints()
        );
    }

    private static TicketTemplateStatus toTemplateStatus(EavSchemaStatus status) {
        return switch (status) {
            case DRAFT -> throw new IllegalStateException("Draft template is not a public resource");
            case PUBLISHED -> TicketTemplateStatus.ACTIVE;
            case RETIRED -> TicketTemplateStatus.SUPERSEDED;
        };
    }

    private static String requireNonBlank(String value, String label) {
        Objects.requireNonNull(value);
        if (value.isBlank()) {
            throw new IllegalArgumentException(label + " must not be blank");
        }
        return value;
    }
}
