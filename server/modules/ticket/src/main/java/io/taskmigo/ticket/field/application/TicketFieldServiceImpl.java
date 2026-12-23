package io.taskmigo.ticket.field.application;

import io.taskmigo.eav.query.EavQueryField;
import io.taskmigo.eav.schema.application.EavSchemaService;
import io.taskmigo.eav.schema.domain.EavEnumOption;
import io.taskmigo.eav.schema.domain.LocalizedLabel;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.ticket.field.application.api.RegisteredTicketField;
import io.taskmigo.ticket.field.application.api.TicketFieldException;
import io.taskmigo.ticket.field.application.api.TicketFieldOption;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldStatus;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Manages the lifecycle of shared Ticket field definitions.
@Transactional
public class TicketFieldServiceImpl implements TicketFieldService {

    private final TicketFieldRegistry registry;
    private final EavSchemaService schemas;

    public TicketFieldServiceImpl(TicketFieldRegistry registry, EavSchemaService schemas) {
        this.registry = Objects.requireNonNull(registry);
        this.schemas = Objects.requireNonNull(schemas);
    }

    @Override
    public RegisteredTicketField create(String key, Map<String, String> labels, TicketFieldType dataType) {
        TicketFieldRegistry.Entry entry = new TicketFieldRegistry.Entry(
            UUID.randomUUID(),
            key,
            new LocalizedLabel(labels),
            dataType,
            TicketFieldStatus.ACTIVE
        );
        if (this.registry.findByKey(key).isPresent()) {
            throw new TicketFieldException(DomainFailureType.CONFLICT, "Ticket field key already exists: " + key);
        }
        this.registry.insert(entry);
        return this.toInfo(entry);
    }

    @Transactional(readOnly = true)
    @Override
    public RegisteredTicketField get(UUID id) {
        return this.toInfo(
            this.registry
                .findById(id)
                .orElseThrow(() -> new TicketFieldException(DomainFailureType.NOT_FOUND, "Unknown Ticket field: " + id))
        );
    }

    @Transactional(readOnly = true)
    @Override
    public List<RegisteredTicketField> list() {
        List<TicketFieldRegistry.Entry> entries = this.registry.findAll();
        Map<UUID, List<EavEnumOption>> published = this.publishedOptions(entries);
        return entries
            .stream()
            .sorted(Comparator.comparing(TicketFieldRegistry.Entry::key))
            .map(entry -> toInfo(entry, published.getOrDefault(entry.id(), List.of())))
            .toList();
    }

    @Override
    public RegisteredTicketField update(
        UUID id,
        @Nullable Map<String, ? extends @Nullable String> labels,
        @Nullable TicketFieldStatus status
    ) {
        TicketFieldRegistry.Entry previous = this.registry
            .lockById(id)
            .orElseThrow(() -> new TicketFieldException(DomainFailureType.NOT_FOUND, "Unknown Ticket field: " + id));
        TicketFieldStatus nextStatus = status == null ? previous.status() : status;
        if (previous.status() == TicketFieldStatus.ARCHIVED && nextStatus != TicketFieldStatus.ARCHIVED) {
            throw new TicketFieldException(
                DomainFailureType.CONFLICT,
                "An archived Ticket field cannot be reactivated"
            );
        }
        TicketFieldRegistry.Entry entry = new TicketFieldRegistry.Entry(
            previous.id(),
            previous.key(),
            labels == null ? previous.labels() : previous.labels().patch(labels),
            previous.dataType(),
            nextStatus
        );
        this.registry.update(entry);
        return this.toInfo(entry);
    }

    private Map<UUID, List<EavEnumOption>> publishedOptions(List<TicketFieldRegistry.Entry> entries) {
        List<UUID> enumFields = entries
            .stream()
            .filter(entry -> entry.dataType() == TicketFieldType.ENUM)
            .map(TicketFieldRegistry.Entry::id)
            .toList();
        return enumFields.isEmpty() ? Map.of() : this.schemas.publishedOptions(enumFields);
    }

    private RegisteredTicketField toInfo(TicketFieldRegistry.Entry entry) {
        return toInfo(entry, this.publishedOptions(List.of(entry)).getOrDefault(entry.id(), List.of()));
    }

    private static RegisteredTicketField toInfo(TicketFieldRegistry.Entry entry, List<EavEnumOption> published) {
        EavQueryField query = TicketFieldMappings.queryField(entry);
        return new RegisteredTicketField(
            entry.id(),
            entry.key(),
            entry.labels().values(),
            entry.dataType(),
            entry.status(),
            query.operators().stream().sorted().toList(),
            query.sortable(),
            query.nullable(),
            published
                .stream()
                .map(option -> new TicketFieldOption(option.key(), option.labels().values()))
                .toList()
        );
    }
}
