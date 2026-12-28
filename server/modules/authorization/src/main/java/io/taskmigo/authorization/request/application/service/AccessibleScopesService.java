package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.HeldStatementResolver;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import java.util.Collection;
import java.util.List;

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
    public List<AccessScope> among(
        Collection<AccessScope> candidates,
        AuthorizationPrincipal principal,
        Collection<AuthorizationRequest> requests
    ) {
        List<EffectiveStatement> held = this.statements.resolveEverywhere(principal.id());
        RequestAuthorization decisions = new RequestAuthorizationService(
            (_, accessScope) ->
                held
                    .stream()
                    .filter(each -> applies(each.statement(), accessScope))
                    .toList(),
            this.artifacts,
            this.roles
        );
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

    private static boolean applies(StatementInfo statement, AccessScope accessScope) {
        return statement.applicability().covers(accessScope);
    }

    private static boolean mayAllow(StatementInfo statement, AuthorizationRequest request) {
        if (
            statement.effect() != Effect.ALLOW ||
            statement.scope() != Scope.REQUEST ||
            !applies(statement, request.accessScope())
        ) {
            return false;
        }
        try {
            return StatementArtifactFactory.covers(statement, request.method(), request.path());
        } catch (AuthorizationException _) {
            return false;
        }
    }
}
