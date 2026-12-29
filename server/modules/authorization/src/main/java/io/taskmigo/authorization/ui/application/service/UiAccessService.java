package io.taskmigo.authorization.ui.application.service;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.ConditionFunctions;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.request.application.service.RequestConditions;
import io.taskmigo.authorization.request.application.service.RoleFunctions;
import io.taskmigo.authorization.request.application.service.StatementArtifactFactory;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider.Evaluation;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider.State;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.ui.UiResource;
import io.taskmigo.authorization.ui.UiResourcePattern;
import io.taskmigo.authorization.ui.application.api.UiAccess;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/// Decides every part with the truth table of requests: default deny, Deny wins and a failing condition denies.
///
/// Each condition is evaluated once, because it cannot depend on the part.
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
        ConditionFunctions functions = new RoleFunctions(this.roles);
        Map<String, ?> roots = Map.of(
            "principal",
            Map.of("id", principal.id().toString(), "username", principal.username())
        );
        List<Rule> rules;
        try {
            rules = this.statements
                .resolve(principal.id(), accessScope)
                .stream()
                .map(EffectiveStatement::statement)
                .filter(statement -> statement.scope() == Scope.UI)
                .map(statement -> this.rule(statement, roots, functions))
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

    private Rule rule(StatementInfo statement, Map<String, ?> roots, ConditionFunctions functions) {
        UiResourcePattern pattern = UiResourcePattern.parse(statement.target().requiredUi().resource());
        Evaluation evaluation;
        try {
            evaluation = RequestConditions.evaluate(
                this.artifacts.compileUi(statement.policy()),
                roots,
                functions.of(statement.accessScope())
            );
        } catch (AuthorizationException exception) {
            LOGGER.warn("Cannot evaluate the Statement {}: {}", statement.code(), exception.getMessage());
            evaluation = Evaluation.ERROR;
        }
        return new Rule(statement.effect(), pattern, evaluation);
    }

    private static boolean allows(List<Rule> rules, UiResource resource) {
        State state = DECIDER.start(List.of());
        for (Rule rule : rules) {
            if (rule.targets(resource)) {
                state = DECIDER.apply(state, rule.effect(), rule.evaluation());
            }
        }
        return DECIDER.finish(state).allowed();
    }

    /// A Deny also keeps its effect on a part that was renamed; an Allow does not, so that a rename never gives more.
    private record Rule(Effect effect, UiResourcePattern pattern, Evaluation evaluation) {
        boolean targets(UiResource resource) {
            return (
                this.pattern.matches(resource.id()) ||
                (this.effect == Effect.DENY && resource.replaces().stream().anyMatch(this.pattern::matches))
            );
        }
    }
}
