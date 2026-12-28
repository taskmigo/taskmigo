package io.taskmigo.authorization.ui.application.service;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.ConditionFunctions;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.request.application.service.RoleFunctions;
import io.taskmigo.authorization.request.application.service.StatementArtifactFactory;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider.State;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.ui.UiResource;
import io.taskmigo.authorization.ui.application.api.UiAccess;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/// Decides every part with the truth table of requests: default deny, Deny wins and a failing condition denies.
public final class UiAccessService implements UiAccess {

    private static final Logger LOGGER = LoggerFactory.getLogger(UiAccessService.class);
    private static final RequestAuthorizationDecider DECIDER = new RequestAuthorizationDecider();

    private final EffectiveStatementResolver statements;
    private final StatementArtifactFactory artifacts;
    private final EffectiveRoleResolver roles;
    private final UiResourceCatalog catalog;

    public UiAccessService(
        EffectiveStatementResolver statements,
        StatementArtifactFactory artifacts,
        EffectiveRoleResolver roles,
        UiResourceCatalog catalog
    ) {
        this.statements = statements;
        this.artifacts = artifacts;
        this.roles = roles;
        this.catalog = catalog;
    }

    @Override
    public List<String> allowed(AuthorizationPrincipal principal, AccessScope accessScope) {
        ConditionFunctions functions = new RoleFunctions(this.roles, accessScope);
        List<UiRule> rules;
        try {
            rules = this.statements
                .resolve(principal.id(), accessScope)
                .stream()
                .map(EffectiveStatement::statement)
                .filter(statement -> statement.scope() == Scope.UI)
                .map(statement -> this.rule(statement, principal, functions))
                .toList();
        } catch (IllegalArgumentException exception) {
            // Nothing says which parts such a Statement was about, so none is shown.
            LOGGER.warn("Hid everything because a stored UI target cannot be read: {}", exception.getMessage());
            return List.of();
        }
        return this.catalog
            .resources(accessScope)
            .stream()
            .filter(resource -> allows(rules, resource))
            .map(UiResource::id)
            .toList();
    }

    private UiRule rule(StatementInfo statement, AuthorizationPrincipal principal, ConditionFunctions functions) {
        UiRule rule = UiRule.of(statement, this.artifacts, principal, functions.of(statement.accessScope()));
        if (rule.error() != null) {
            LOGGER.warn("Cannot evaluate the Statement {}: {}", statement.code(), rule.error());
        }
        return rule;
    }

    private static boolean allows(List<UiRule> rules, UiResource resource) {
        State state = DECIDER.start(List.of());
        for (UiRule rule : rules) {
            if (rule.targets(resource)) {
                state = DECIDER.apply(state, rule.effect(), rule.evaluation());
            }
        }
        return DECIDER.finish(state).allowed();
    }
}
