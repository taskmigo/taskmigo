package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.RequestAuthorizationResult;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.HeldStatementResolver;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Decides requests in many access scopes from Statements that are read only once.
public final class AccessibleScopesService implements AccessibleScopes {

    private final HeldStatementResolver statements;
    private final StatementArtifactFactory artifacts;
    private final EffectiveRoleResolver roles;

    public AccessibleScopesService(
        HeldStatementResolver statements,
        StatementArtifactFactory artifacts,
        EffectiveRoleResolver roles
    ) {
        this.statements = statements;
        this.artifacts = artifacts;
        this.roles = roles;
    }

    @Override
    public @Nullable Set<UUID> candidates(
        AccessScope.Type type,
        AuthorizationPrincipal principal,
        Collection<AuthorizationRequest> requests
    ) {
        Set<UUID> named = new HashSet<>();
        for (EffectiveStatement each : this.statements.resolveEverywhere(principal.id())) {
            StatementInfo statement = each.statement();
            // Only an Allow of one of these requests opens a scope, so no other Statement adds a candidate.
            if (requests.stream().noneMatch(request -> allows(statement, request))) {
                continue;
            }
            Applicability applicability = statement.applicability();
            if (applicability.kind() == Applicability.Kind.ALL || applicability.scopeType() == type) {
                return null;
            }
            AccessScope only = applicability.scope();
            if (only != null && only.type() == type) {
                named.add(Objects.requireNonNull(only.id()));
            }
        }
        return named;
    }

    @Override
    public List<AccessScope> among(
        Collection<AccessScope> candidates,
        AuthorizationPrincipal principal,
        Collection<AuthorizationRequest> requests
    ) {
        List<EffectiveStatement> held = this.statements.resolveEverywhere(principal.id());
        RequestAuthorization decisions = this.decisions(held, this.artifacts);
        return candidates
            .stream()
            .filter(candidate ->
                requests
                    .stream()
                    .map(request -> request.in(candidate))
                    .anyMatch(
                        request ->
                            // A cheap check first, because most Users have access in few of the candidates.
                            held.stream().anyMatch(each -> mayAllow(each.statement(), request)) &&
                            decisions.authorize(principal, request).granted()
                    )
            )
            .toList();
    }

    @Override
    public Map<AccessScope, AuthorizationContext> granted(
        Collection<AccessScope> candidates,
        AuthorizationPrincipal principal,
        AuthorizationRequest request
    ) {
        List<EffectiveStatement> held = this.statements.resolveEverywhere(principal.id());
        // A cheap check first, so that nothing is read for the candidates that no Allow can open.
        List<AccessScope> possible = candidates
            .stream()
            .filter(candidate -> held.stream().anyMatch(each -> mayAllow(each.statement(), request.in(candidate))))
            .toList();
        RequestAuthorization decisions = this.decisions(held, this.artifacts.reading(possible));
        Map<AccessScope, AuthorizationContext> granted = new LinkedHashMap<>();
        for (AccessScope candidate : possible) {
            RequestAuthorizationResult result = decisions.authorize(principal, request.in(candidate));
            if (result.granted()) {
                granted.put(candidate, result.context());
            }
        }
        return granted;
    }

    private RequestAuthorization decisions(List<EffectiveStatement> held, StatementArtifactFactory factory) {
        return new RequestAuthorizationService(
            (_, accessScope) ->
                held
                    .stream()
                    .filter(each -> applies(each.statement(), accessScope))
                    .toList(),
            factory,
            this.roles
        );
    }

    private static boolean applies(StatementInfo statement, AccessScope accessScope) {
        return statement.applicability().covers(accessScope);
    }

    private static boolean mayAllow(StatementInfo statement, AuthorizationRequest request) {
        return applies(statement, request.accessScope()) && allows(statement, request);
    }

    /// Returns whether the Statement can allow the request where it applies.
    private static boolean allows(StatementInfo statement, AuthorizationRequest request) {
        if (statement.effect() != Effect.ALLOW || statement.scope() != Scope.REQUEST) {
            return false;
        }
        try {
            return StatementArtifactFactory.covers(statement, request.method(), request.path());
        } catch (AuthorizationException _) {
            return false;
        }
    }
}
