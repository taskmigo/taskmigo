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

/// Resolves immutable runtime custom-field snapshots, each from the Ticket registry of one Organization.
public final class TicketQueryFieldCatalog implements AccessScopeFields {

    private static final String SNAPSHOT_KEY = TicketQueryFieldCatalog.class.getName() + ".snapshot";

    private final TicketFieldRegistry registry;

    public TicketQueryFieldCatalog(TicketFieldRegistry registry) {
        this.registry = Objects.requireNonNull(registry);
    }

    /// Only an Organization has Ticket Fields; the Instance and Projects own none.
    @Override
    public QueryFieldContext in(AccessScope accessScope) {
        return accessScope.type() == AccessScope.Type.ORGANIZATION
            ? this.take(accessScope.id())
            : QueryFieldContext.empty();
    }

    private QueryFieldContext take(UUID organizationId) {
        Map<String, EavQueryField> fields = this.registry
            .findAll(organizationId)
            .stream()
            .map(TicketFieldMappings::queryField)
            .collect(Collectors.toUnmodifiableMap(EavQueryField::key, Function.identity()));
        return new QueryFieldContext(Map.of(SNAPSHOT_KEY, new Snapshot(organizationId, fields)));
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

    /// Returns the Organization whose fields a context holds, which also owns the Tickets of that context.
    public Optional<UUID> organizationId(QueryFieldContext context) {
        return context.values().get(SNAPSHOT_KEY) instanceof Snapshot snapshot
            ? Optional.of(snapshot.organizationId())
            : Optional.empty();
    }

    private record Snapshot(UUID organizationId, Map<String, EavQueryField> fields) {
        private Snapshot {
            Objects.requireNonNull(organizationId);
            fields = Map.copyOf(Objects.requireNonNull(fields));
        }
    }
}
