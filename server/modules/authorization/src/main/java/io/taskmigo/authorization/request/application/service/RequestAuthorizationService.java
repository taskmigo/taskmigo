package io.taskmigo.authorization.request.application.service;

import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationRegistry;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.RequestAuthorizationResult;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.authorization.request.application.model.AuthorizationOperation;
import io.taskmigo.authorization.request.application.model.AuthorizationSnapshot;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider.Evaluation;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider.Rule;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider.State;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.language.CompiledSource;
import io.taskmigo.language.FunctionCalls;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/// Resolves one authorization operation and delegates Request decision semantics to the pure domain decider.
public final class RequestAuthorizationService implements RequestAuthorization {

    private static final Logger LOGGER = LoggerFactory.getLogger(RequestAuthorizationService.class);

    private static final RequestAuthorizationDecider DECIDER = new RequestAuthorizationDecider();

    private final EffectiveStatementResolver statements;
    private final StatementArtifactFactory artifacts;
    private final EffectiveRoleResolver roles;

    private final ObservationRegistry observations;

    public RequestAuthorizationService(
        EffectiveStatementResolver statements,
        StatementArtifactFactory artifacts,
        EffectiveRoleResolver roles
    ) {
        this(statements, artifacts, roles, ObservationRegistry.NOOP);
    }

    /// Creates the service with observations around the phases of one authorization.
    public RequestAuthorizationService(
        EffectiveStatementResolver statements,
        StatementArtifactFactory artifacts,
        EffectiveRoleResolver roles,
        ObservationRegistry observations
    ) {
        this.statements = statements;
        this.artifacts = artifacts;
        this.roles = roles;
        this.observations = observations;
    }

    /// Authorizes typed request inputs and returns the same operation context used by the decision.
    @Override
    public RequestAuthorizationResult authorize(AuthorizationPrincipal principal, AuthorizationRequest request) {
        FunctionCalls functions = new RoleFunctions(this.roles);
        AuthorizationRequest known = request.withBody(BodyLists.none());
        List<EffectiveStatement> effective = List.of();
        try {
            effective = this.resolve(principal.id());
            AuthorizationSnapshot snapshot = this.snapshot(
                principal.id(),
                effective,
                request.method(),
                request.path(),
                new RequestConditions(principal, known, functions).roots()
            );
            known = request.withBody(BodyLists.read(request.body(), snapshot.executableStatements()));
            RequestConditions conditions = new RequestConditions(principal, known, functions);
            boolean granted = this.observe("authorization.policies.evaluate", () ->
                this.authorize(snapshot, request.method(), request.path(), conditions::evaluate).allowed()
            );
            return new RequestAuthorizationResult(
                granted,
                new AuthorizationOperation(
                    snapshot,
                    request.method(),
                    request.path(),
                    evidence(principal, known, effective, granted, functions)
                )
            );
        } catch (AuthorizationException exception) {
            LOGGER.warn(
                "Denied {} {} because a Statement cannot be evaluated: {}",
                request.method(),
                request.path(),
                exception.getMessage()
            );
            return new RequestAuthorizationResult(
                false,
                new FailedAuthorizationContext(evidence(principal, known, effective, false, functions))
            );
        }
    }

    /// Returns whether a user is allowed to perform an HTTP request.
    ///
    /// Matching allow Statements grant access, while a matching deny Statement always overrides an allow. A policy
    /// failure returns a denied decision.
    ///
    /// @param userId the user whose effective Statements are evaluated
    /// @param method the HTTP method of the request
    /// @param path the request path without a query string
    /// @param roots the principal and request values exposed to authorization policies
    /// @return the transport-neutral authorization decision
    RequestAuthorizationDecision authorize(UUID userId, String method, String path, Map<String, ?> roots) {
        try {
            return this.authorize(this.snapshot(userId, method, path, roots), method, path);
        } catch (AuthorizationException exception) {
            return new RequestAuthorizationDecision(false);
        }
    }

    /// Evaluates a request using an already established authorization snapshot.
    ///
    /// @param snapshot the immutable authorization state for this operation
    /// @param method the HTTP method of the request
    /// @param path the request path without a query string
    /// @return the transport-neutral authorization decision
    RequestAuthorizationDecision authorize(AuthorizationSnapshot snapshot, String method, String path) {
        return this.authorize(snapshot, method, path, policy ->
            RequestConditions.evaluate(policy, snapshot.roots(), FunctionCalls.NONE)
        );
    }

    private RequestAuthorizationDecision authorize(
        AuthorizationSnapshot snapshot,
        String method,
        String path,
        Function<CompiledSource, Evaluation> conditions
    ) {
        List<PolicyRule> rules = new ArrayList<>();
        for (var artifact : snapshot.executableStatements()) {
            StatementInfo statement = artifact.statement();
            if (statement.scope() == Scope.REQUEST && artifact.matches(method, path)) {
                rules.add(new PolicyRule(statement.effect(), artifact.policy()));
            }
        }

        State state = DECIDER.start(
            rules
                .stream()
                .map(rule -> new Rule(rule.effect(), constantTrue(rule.policy())))
                .toList()
        );
        for (PolicyRule rule : rules) {
            if (state.terminal()) {
                break;
            }
            state = DECIDER.apply(state, rule.effect(), conditions.apply(rule.policy()));
        }
        return new RequestAuthorizationDecision(DECIDER.finish(state).allowed());
    }

    /// Creates the one authorization snapshot used by a request operation.
    ///
    /// @param userId the user whose effective authorization state is captured
    /// @param method the current request method used to select target-matching Statements
    /// @param path the current request path used to select target-matching Statements
    /// @param roots the approved principal and request values for the operation
    /// @return an immutable authorization snapshot
    AuthorizationSnapshot snapshot(UUID userId, String method, String path, Map<String, ?> roots) {
        return this.snapshot(userId, this.resolve(userId), method, path, roots);
    }

    private AuthorizationSnapshot snapshot(
        UUID userId,
        List<EffectiveStatement> effective,
        String method,
        String path,
        Map<String, ?> roots
    ) {
        return new AuthorizationSnapshot(
            userId,
            this.observe("authorization.policies.compile", () -> this.artifacts.build(effective, method, path)),
            roots
        );
    }

    private List<EffectiveStatement> resolve(UUID userId) {
        return this.observe("authorization.statements.resolve", () -> this.statements.resolve(userId));
    }

    private <T> T observe(String name, Supplier<T> phase) {
        return Objects.requireNonNull(Observation.createNotStarted(name, this.observations).observe(phase));
    }

    private static boolean constantTrue(CompiledSource policy) {
        return policy.constantBoolean().orElse(false);
    }

    private static AuthorizationEvidence evidence(
        AuthorizationPrincipal principal,
        AuthorizationRequest request,
        List<EffectiveStatement> effective,
        boolean granted,
        FunctionCalls functions
    ) {
        return new AuthorizationEvidence(
            principal,
            request,
            effective.stream().map(EffectiveStatement::statement).toList(),
            granted,
            functions
        );
    }

    private record PolicyRule(Effect effect, CompiledSource policy) {}

    private record FailedAuthorizationContext(AuthorizationEvidence evidence) implements AuthorizationContext {}
}
