package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.embeddedlanguage.AuthorizationCompilationProfile;
import io.taskmigo.authorization.embeddedlanguage.AuthorizationEmbeddedLanguageSchemas;
import io.taskmigo.authorization.object.AccessScopeFields;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.request.RequestBodyListResolver;
import io.taskmigo.authorization.request.application.model.StatementExecutionArtifact;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.StatementTargetPathMatcher;
import io.taskmigo.language.CompilationProfile;
import io.taskmigo.language.CompiledSource;
import io.taskmigo.language.EmbeddedLanguageException;
import io.taskmigo.language.EnvironmentSchema;
import io.taskmigo.language.LanguageCompiler;
import io.taskmigo.language.LanguageDiagnostic;
import io.taskmigo.query.QueryFieldContext;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.function.Supplier;

/// Builds fresh executable Statement derivatives from authoritative Statement state.
public final class StatementArtifactFactory {

    private final LanguageCompiler compiler;
    private final ObjectAuthorizationTargetResolver targetResolver;
    private final RequestBodyListResolver bodyLists;
    private final AccessScopeFields fields;

    /// Creates a factory using the default Language compiler limits.
    public StatementArtifactFactory(ObjectAuthorizationTargetResolver targetResolver) {
        this(new LanguageCompiler(), targetResolver);
    }

    /// Creates a factory for conditions that do not read the request body.
    public StatementArtifactFactory(LanguageCompiler compiler, ObjectAuthorizationTargetResolver targetResolver) {
        this(compiler, targetResolver, RequestBodyListResolver.NONE, AccessScopeFields.NONE);
    }

    public StatementArtifactFactory(
        LanguageCompiler compiler,
        ObjectAuthorizationTargetResolver targetResolver,
        RequestBodyListResolver bodyLists,
        AccessScopeFields fields
    ) {
        this.compiler = compiler;
        this.targetResolver = targetResolver;
        this.bodyLists = bodyLists;
        this.fields = fields;
    }

    /// Reads the runtime fields that Object Statements can name in an access scope.
    QueryFieldContext fieldsIn(AccessScope accessScope) {
        return this.fields.in(accessScope);
    }

    public List<StatementExecutionArtifact> build(
        Collection<EffectiveStatement> statements,
        String requestMethod,
        String requestPath,
        QueryFieldContext fields
    ) {
        List<StatementExecutionArtifact> result = new ArrayList<>();
        for (EffectiveStatement effective : statements) {
            StatementInfo statement = effective.statement();
            if (covers(statement, requestMethod, requestPath)) {
                result.add(this.build(statement, fields));
            }
        }
        return List.copyOf(result);
    }

    /// Compiles one Statement. The result does not depend on the request, except on its runtime fields.
    ///
    /// @param fields the runtime fields that the policy may name
    /// @throws AuthorizationException when the target or policy is invalid
    StatementExecutionArtifact build(StatementInfo statement, QueryFieldContext fields) {
        StatementTargetPathMatcher pathMatcher = pathMatcher(statement);
        return new StatementExecutionArtifact(statement, this.compile(statement, pathMatcher, fields), pathMatcher);
    }

    /// Returns whether the target of a Statement includes the request.
    ///
    /// @throws AuthorizationException when the target path of a Statement for this method is invalid
    public static boolean covers(StatementInfo statement, String requestMethod, String requestPath) {
        // A UI Statement selects parts of the user interface and never takes part in deciding a request.
        return (
            statement.scope() != Scope.UI &&
            methodMatches(statement, requestMethod) &&
            pathMatcher(statement).matches(requestPath)
        );
    }

    /// Compiles one policy exactly as a matching request would.
    ///
    /// @throws AuthorizationException when the policy is invalid for the scope and target
    CompiledSource compile(
        Scope scope,
        String method,
        StatementTargetPathMatcher pathMatcher,
        String policy,
        QueryFieldContext fields
    ) {
        return compiled(() ->
            this.compiler.compile(policy, this.schema(scope, method, pathMatcher, policy, fields), profile(scope))
        );
    }

    private CompiledSource compile(
        StatementInfo statement,
        StatementTargetPathMatcher pathMatcher,
        QueryFieldContext fields
    ) {
        try {
            return this.compile(
                statement.scope(),
                statement.target().requiredApi().method(),
                pathMatcher,
                statement.policy(),
                fields
            );
        } catch (AuthorizationException exception) {
            throw named(statement, exception);
        }
    }

    private static CompiledSource compiled(Supplier<CompiledSource> compilation) {
        try {
            return compilation.get();
        } catch (EmbeddedLanguageException exception) {
            LanguageDiagnostic.SourceSpan span = exception.diagnostics().getFirst().span();
            throw new AuthorizationException(
                "Invalid Statement policy: " +
                    exception.getMessage() +
                    " (line " +
                    span.startLine() +
                    ", column " +
                    (span.startColumn() + 1) +
                    ")"
            );
        }
    }

    /// Compiles one UI condition exactly as deciding what a screen shows does.
    ///
    /// @throws AuthorizationException when the condition is invalid
    public CompiledSource compileUi(String policy) {
        return compiled(() ->
            this.compiler.compile(
                policy,
                AuthorizationEmbeddedLanguageSchemas.ui(),
                AuthorizationCompilationProfile.uiPolicy()
            )
        );
    }

    private EnvironmentSchema schema(
        Scope scope,
        String method,
        StatementTargetPathMatcher pathMatcher,
        String policy,
        QueryFieldContext fields
    ) {
        return switch (scope) {
            case REQUEST -> AuthorizationEmbeddedLanguageSchemas.request(
                // Finding the lists takes far more work than compiling, and few conditions read the body.
                policy.contains("body") ? this.bodyLists.applicable(method, pathMatcher) : Set.of()
            );
            case OBJECT -> AuthorizationEmbeddedLanguageSchemas.object(
                this.targetResolver.applicable(method, pathMatcher),
                fields
            );
            case DELEGATION -> AuthorizationEmbeddedLanguageSchemas.delegation();
            case UI -> AuthorizationEmbeddedLanguageSchemas.ui();
        };
    }

    private static CompilationProfile profile(Scope scope) {
        return switch (scope) {
            case REQUEST -> AuthorizationCompilationProfile.requestPolicy();
            case OBJECT -> AuthorizationCompilationProfile.objectPolicy();
            case DELEGATION -> AuthorizationCompilationProfile.delegationPolicy();
            case UI -> AuthorizationCompilationProfile.uiPolicy();
        };
    }

    private static StatementTargetPathMatcher pathMatcher(StatementInfo statement) {
        try {
            return StatementTargetPathMatcher.compile(statement.target().requiredApi().path());
        } catch (AuthorizationException exception) {
            throw named(statement, exception);
        }
    }

    private static AuthorizationException named(StatementInfo statement, AuthorizationException exception) {
        return new AuthorizationException("Statement " + statement.code() + ": " + exception.getMessage());
    }

    private static boolean methodMatches(StatementInfo statement, String requestMethod) {
        return (
            statement.target().requiredApi().method().equals("*") ||
            statement.target().requiredApi().method().equals(requestMethod)
        );
    }
}
