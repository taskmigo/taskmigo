package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.delegation.AccessChange;
import io.taskmigo.authorization.delegation.AccessDelegationException;
import io.taskmigo.authorization.embeddedlanguage.AuthorizationEmbeddedLanguageSchemas;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.ConditionFunctions;
import io.taskmigo.authorization.request.DelegationRuling;
import io.taskmigo.authorization.request.DelegationRuling.Verdict;
import io.taskmigo.authorization.request.application.model.AuthorizationOperation.JudgedDelegation;
import io.taskmigo.authorization.request.application.model.StatementExecutionArtifact;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider.Evaluation;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.language.FunctionCalls;
import io.taskmigo.query.QueryFieldContext;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/// Decides what a request may give with the Delegation Statements that its caller had when the request was authorized.
///
/// A change needs a matching Allow. A matching Deny or a condition that cannot be evaluated refuses it.
final class HeldDelegation implements JudgedDelegation {

    private static final Logger LOGGER = LoggerFactory.getLogger(HeldDelegation.class);

    private final AuthorizationPrincipal principal;
    private final AuthorizationRequest request;
    private final List<StatementInfo> held;
    private final ConditionFunctions functions;
    private final StatementArtifactFactory artifacts;

    private volatile @Nullable DelegationRuling ruling;

    /// @param held every Statement of the caller that counts in the access scope of the request
    HeldDelegation(
        AuthorizationPrincipal principal,
        AuthorizationRequest request,
        List<StatementInfo> held,
        ConditionFunctions functions,
        StatementArtifactFactory artifacts
    ) {
        this.principal = principal;
        this.request = request;
        this.held = List.copyOf(held);
        this.functions = functions;
        this.artifacts = artifacts;
    }

    @Override
    public void require(AccessChange change) {
        if (!change.accessScope().equals(this.request.accessScope())) {
            throw new IllegalArgumentException("The change is not in the access scope of the request");
        }
        if (!change.givesAccess()) {
            return;
        }
        List<Verdict> verdicts = this.verdicts(change);
        boolean allowed =
            verdicts.stream().noneMatch(verdict -> verdict.error() != null || is(verdict, Effect.DENY)) &&
            verdicts.stream().anyMatch(verdict -> is(verdict, Effect.ALLOW));
        this.ruling = new DelegationRuling(allowed, verdicts);
        if (!allowed) {
            throw new AccessDelegationException();
        }
    }

    @Override
    public @Nullable DelegationRuling ruling() {
        return this.ruling;
    }

    private List<Verdict> verdicts(AccessChange change) {
        Map<String, ?> roots = this.roots(change);
        List<Verdict> verdicts = new ArrayList<>();
        for (StatementInfo statement : this.held) {
            if (statement.scope() != Scope.DELEGATION) {
                continue;
            }
            try {
                if (StatementArtifactFactory.covers(statement, this.request.method(), this.request.path())) {
                    verdicts.add(
                        this.verdict(this.artifacts.build(statement, QueryFieldContext.empty()), roots, change)
                    );
                }
            } catch (AuthorizationException exception) {
                verdicts.add(new Verdict(statement, false, String.valueOf(exception.getMessage())));
            }
        }
        return verdicts;
    }

    private Verdict verdict(StatementExecutionArtifact artifact, Map<String, ?> roots, AccessChange change) {
        FunctionCalls roles = this.functions.of(artifact.statement().accessScope());
        FunctionCalls all = (String name, List<@Nullable Object> arguments) ->
            name.equals(AuthorizationEmbeddedLanguageSchemas.CONFERS_ACCESS_TO)
                ? change.givesCall(
                      String.valueOf(arguments.getFirst()),
                      String.valueOf(arguments.getLast()),
                      this::isAlwaysTrue
                  )
                : roles.call(name, arguments);
        Evaluation evaluation;
        try {
            evaluation = RequestConditions.evaluate(artifact.policy(), roots, all);
        } catch (RuntimeException exception) {
            LOGGER.warn("Cannot evaluate the delegation of {}", artifact.statement().code(), exception);
            evaluation = Evaluation.ERROR;
        }
        return new Verdict(
            artifact.statement(),
            evaluation == Evaluation.MATCHES,
            evaluation == Evaluation.ERROR ? "The condition cannot be evaluated for this change" : null
        );
    }

    private Map<String, ?> roots(AccessChange change) {
        Map<String, @Nullable Object> roots = new HashMap<>(
            new RequestConditions(this.principal, this.request, this.functions).roots()
        );
        roots.put(
            "change",
            Map.of(
                "roles",
                change.givenRoles(),
                "statements",
                change.givenStatements(),
                "reachesOtherScopes",
                change.reachesOtherScopes(),
                "expandsDelegation",
                change.expandsDelegation(this.held)
            )
        );
        return roots;
    }

    /// A Statement that cannot be read keeps nobody away for certain.
    private boolean isAlwaysTrue(StatementInfo statement) {
        try {
            return this.artifacts.build(statement, QueryFieldContext.empty()).policy().constantBoolean().orElse(false);
        } catch (AuthorizationException _) {
            return false;
        }
    }

    private static boolean is(Verdict verdict, Effect effect) {
        return verdict.matches() && verdict.statement().effect() == effect;
    }
}
