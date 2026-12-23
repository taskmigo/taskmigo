package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.object.application.api.ObjectAuthorization;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementTargetPathMatcher;
import io.taskmigo.authorization.statement.application.StatementPolicyValidator;
import io.taskmigo.language.LanguageType;

/// Validates new Statements with the same compilation that authorizes requests, so the two cannot disagree.
public final class RuntimeStatementPolicyValidator implements StatementPolicyValidator {

    private final StatementArtifactFactory artifacts;
    private final ObjectAuthorization objects;
    private final ObjectAuthorizationTargetResolver targetResolver;

    public RuntimeStatementPolicyValidator(
        StatementArtifactFactory artifacts,
        ObjectAuthorization objects,
        ObjectAuthorizationTargetResolver targetResolver
    ) {
        this.artifacts = artifacts;
        this.objects = objects;
        this.targetResolver = targetResolver;
    }

    @Override
    public void validate(Scope scope, String method, String path, String policy) {
        StatementTargetPathMatcher pathMatcher = StatementTargetPathMatcher.compile(path);
        if (this.artifacts.compile(scope, method, pathMatcher, policy).resultType() != LanguageType.Scalar.BOOL) {
            throw new AuthorizationException("Invalid Statement policy: the result must be true or false");
        }
        // A path that names one concrete resource matches no route template, so no operation schema applies to it.
        if (scope == Scope.OBJECT && !this.targetResolver.applicable(method, pathMatcher).isEmpty()) {
            this.objects.validatePolicy(policy, method, path);
        }
    }
}
