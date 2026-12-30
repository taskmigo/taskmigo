package io.taskmigo.ticket.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.AccessScopeFields;
import io.taskmigo.eav.query.EavQueryField;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.ticket.field.application.TicketFieldMappings;
import io.taskmigo.ticket.field.application.TicketFieldRegistry;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/// Resolves immutable runtime custom-field snapshots, each from the Ticket registry of one Organization or Project.
public final class TicketQueryFieldCatalog implements AccessScopeFields {

    private static final String SNAPSHOT_KEY = TicketQueryFieldCatalog.class.getName() + ".snapshot";

    private final TicketFieldRegistry registry;

    public TicketQueryFieldCatalog(TicketFieldRegistry registry) {
        this.registry = Objects.requireNonNull(registry);
    }

    /// Organizations and Projects have Ticket Fields of their own; the Instance has none.
    @Override
    public QueryFieldContext in(AccessScope accessScope) {
        return accessScope.type() == AccessScope.Type.INSTANCE
            ? QueryFieldContext.empty()
            : this.take(accessScope.id());
    }

    private QueryFieldContext take(UUID ownerId) {
        Map<String, EavQueryField> fields = this.registry
            .findAll(ownerId)
            .stream()
            .map(TicketFieldMappings::queryField)
            .collect(Collectors.toUnmodifiableMap(EavQueryField::key, Function.identity()));
        return new QueryFieldContext(Map.of(SNAPSHOT_KEY, new Snapshot(ownerId, fields)));
    }

    /// Extracts the resolved runtime fields from a context, which are none for an empty context.
    public Map<String, EavQueryField> fields(QueryFieldContext context) {
        Objects.requireNonNull(context);
        Object raw = context.values().get(SNAPSHOT_KEY);
        if (raw == null) {
            return Map.of();
        }
        if (!(raw instanceof Snapshot snapshot)) {
            throw new IllegalArgumentException("Ticket query field context contains an invalid runtime snapshot");
        }
        return snapshot.fields();
    }

    /// Returns the owner whose fields a context holds, which also owns the Tickets of that context.
    public Optional<UUID> ownerId(QueryFieldContext context) {
        return context.values().get(SNAPSHOT_KEY) instanceof Snapshot snapshot
            ? Optional.of(snapshot.ownerId())
            : Optional.empty();
    }

    private record Snapshot(UUID ownerId, Map<String, EavQueryField> fields) {
        private Snapshot {
            Objects.requireNonNull(ownerId);
            fields = Map.copyOf(Objects.requireNonNull(fields));
        }
    }
}
