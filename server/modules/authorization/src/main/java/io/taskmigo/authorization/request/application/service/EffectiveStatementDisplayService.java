package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.application.api.EffectiveStatementDisplay;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.statement.StatementInfo;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/// Lists a User's effective Statements for display, deduplicated by Statement identity.
public final class EffectiveStatementDisplayService implements EffectiveStatementDisplay {

    private final EffectiveStatementResolver statements;

    public EffectiveStatementDisplayService(EffectiveStatementResolver statements) {
        this.statements = statements;
    }

    @Override
    public List<Item> list(UUID userId) {
        Map<UUID, Item> items = new LinkedHashMap<>();
        for (EffectiveStatement effective : this.statements.resolve(userId, AccessScope.INSTANCE)) {
            StatementInfo statement = effective.statement();
            items.put(statement.id(), new Item(statement.code(), statement.description()));
        }
        return items.values().stream().sorted(Comparator.comparing(Item::code)).toList();
    }
}
