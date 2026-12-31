package io.taskmigo.ticket.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.AccessScopeFields;
import io.taskmigo.eav.query.EavQueryField;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.ticket.field.application.TicketFieldMappings;
import io.taskmigo.ticket.field.application.TicketFieldRegistry;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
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

    @Override
    public Map<AccessScope, QueryFieldContext> inAll(Collection<AccessScope> accessScopes) {
        Map<UUID, List<TicketFieldRegistry.Entry>> owned = this.registry.findAllOfOwners(
            accessScopes
                .stream()
                .filter(accessScope -> accessScope.type() != AccessScope.Type.INSTANCE)
                .map(AccessScope::id)
                .toList()
        );
        Map<AccessScope, QueryFieldContext> fields = new LinkedHashMap<>();
        accessScopes.forEach(accessScope ->
            fields.put(
                accessScope,
                accessScope.type() == AccessScope.Type.INSTANCE
                    ? QueryFieldContext.empty()
                    : context(accessScope.id(), owned.getOrDefault(accessScope.id(), List.of()))
            )
        );
        return fields;
    }

    private QueryFieldContext take(UUID ownerId) {
        return context(ownerId, this.registry.findAll(ownerId));
    }

    private static QueryFieldContext context(UUID ownerId, List<TicketFieldRegistry.Entry> entries) {
        Map<String, EavQueryField> fields = entries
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
