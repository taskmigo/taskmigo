package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.object.application.api.ObjectAuthorization;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementTargetPathMatcher;
import io.taskmigo.authorization.statement.application.StatementPolicyValidator;
import io.taskmigo.authorization.ui.UiResourcePattern;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import io.taskmigo.language.LanguageType;
import io.taskmigo.query.QueryFieldContext;
import java.util.Objects;

/// Validates new Statements with the same compilation that authorizes requests, so the two cannot disagree.
public final class RuntimeStatementPolicyValidator implements StatementPolicyValidator {

    private final StatementArtifactFactory artifacts;
    private final ObjectAuthorization objects;
    private final ObjectAuthorizationTargetResolver targetResolver;

    private final UiResourceCatalog uiResources;

    public RuntimeStatementPolicyValidator(
        StatementArtifactFactory artifacts,
        ObjectAuthorization objects,
        ObjectAuthorizationTargetResolver targetResolver,
        UiResourceCatalog uiResources
    ) {
        this.artifacts = artifacts;
        this.objects = objects;
        this.targetResolver = targetResolver;
        this.uiResources = uiResources;
    }

    @Override
    public void validate(Scope scope, String method, String path, String policy, Applicability applicability) {
        AccessScope only = applicability.scope();
        QueryFieldContext fields = only == null ? QueryFieldContext.empty() : this.artifacts.fieldsIn(only);
        StatementTargetPathMatcher pathMatcher = StatementTargetPathMatcher.compile(path);
        requireTruthValue(this.artifacts.compile(scope, method, pathMatcher, policy, fields).resultType());
        // A path that names one concrete resource matches no route template, so no operation schema applies to it.
        if (scope == Scope.OBJECT && !this.targetResolver.applicable(method, pathMatcher).isEmpty()) {
            this.objects.validatePolicy(policy, method, path, fields);
        }
    }

    @Override
    public void validateUi(String resource, String policy, Applicability applicability) {
        UiResourcePattern pattern;
        try {
            pattern = UiResourcePattern.parse(resource);
        } catch (IllegalArgumentException exception) {
            throw new AuthorizationException(Objects.requireNonNull(exception.getMessage()));
        }
        requireTruthValue(this.artifacts.compileUi(policy).resultType());
        if (!this.uiResources.matchesAny(pattern, applicability)) {
            throw new AuthorizationException(
                "target.ui.resource names no part of the user interface where the Statement applies: " + resource
            );
        }
    }

    private static void requireTruthValue(LanguageType result) {
        if (result != LanguageType.Scalar.BOOL) {
            throw new AuthorizationException("Invalid Statement policy: the result must be true or false");
        }
    }
}
