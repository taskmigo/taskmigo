package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.embeddedlanguage.AuthorizationCompilationProfile;
import io.taskmigo.authorization.embeddedlanguage.AuthorizationEmbeddedLanguageSchemas;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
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
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

/// Builds fresh executable Statement derivatives from authoritative Statement state.
public final class StatementArtifactFactory {

    private final LanguageCompiler compiler;
    private final ObjectAuthorizationTargetResolver targetResolver;

    /// Creates a factory using the default Language compiler limits.
    public StatementArtifactFactory(ObjectAuthorizationTargetResolver targetResolver) {
        this(new LanguageCompiler(), targetResolver);
    }

    public StatementArtifactFactory(LanguageCompiler compiler, ObjectAuthorizationTargetResolver targetResolver) {
        this.compiler = compiler;
        this.targetResolver = targetResolver;
    }

    public List<StatementExecutionArtifact> build(
        Collection<EffectiveStatement> statements,
        String requestMethod,
        String requestPath
    ) {
        List<StatementExecutionArtifact> result = new ArrayList<>();
        for (EffectiveStatement effective : statements) {
            StatementInfo statement = effective.statement();
            if (covers(statement, requestMethod, requestPath)) {
                result.add(this.build(statement));
            }
        }
        return List.copyOf(result);
    }

    /// Compiles one Statement. The result does not depend on the request.
    ///
    /// @throws AuthorizationException when the target or policy is invalid
    StatementExecutionArtifact build(StatementInfo statement) {
        StatementTargetPathMatcher pathMatcher = pathMatcher(statement);
        return new StatementExecutionArtifact(statement, this.compile(statement, pathMatcher), pathMatcher);
    }

    /// Returns whether the target of a Statement includes the request.
    ///
    /// @throws AuthorizationException when the target path of a Statement for this method is invalid
    public static boolean covers(StatementInfo statement, String requestMethod, String requestPath) {
        return methodMatches(statement, requestMethod) && pathMatcher(statement).matches(requestPath);
    }

    /// Compiles one policy exactly as a matching request would.
    ///
    /// @throws AuthorizationException when the policy is invalid for the scope and target
    CompiledSource compile(Scope scope, String method, StatementTargetPathMatcher pathMatcher, String policy) {
        try {
            return this.compiler.compile(policy, this.schema(scope, method, pathMatcher), profile(scope));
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

    private CompiledSource compile(StatementInfo statement, StatementTargetPathMatcher pathMatcher) {
        try {
            return this.compile(statement.scope(), statement.target().api().method(), pathMatcher, statement.policy());
        } catch (AuthorizationException exception) {
            throw named(statement, exception);
        }
    }

    private EnvironmentSchema schema(Scope scope, String method, StatementTargetPathMatcher pathMatcher) {
        return switch (scope) {
            case REQUEST -> AuthorizationEmbeddedLanguageSchemas.request();
            case OBJECT -> AuthorizationEmbeddedLanguageSchemas.object(
                this.targetResolver.applicable(method, pathMatcher)
            );
            case DELEGATION -> AuthorizationEmbeddedLanguageSchemas.delegation();
        };
    }

    private static CompilationProfile profile(Scope scope) {
        return switch (scope) {
            case REQUEST -> AuthorizationCompilationProfile.requestPolicy();
            case OBJECT -> AuthorizationCompilationProfile.objectPolicy();
            case DELEGATION -> AuthorizationCompilationProfile.delegationPolicy();
        };
    }

    private static StatementTargetPathMatcher pathMatcher(StatementInfo statement) {
        try {
            return StatementTargetPathMatcher.compile(statement.target().api().path());
        } catch (AuthorizationException exception) {
            throw named(statement, exception);
        }
    }

    private static AuthorizationException named(StatementInfo statement, AuthorizationException exception) {
        return new AuthorizationException("Statement " + statement.code() + ": " + exception.getMessage());
    }

    private static boolean methodMatches(StatementInfo statement, String requestMethod) {
        return statement.target().api().method().equals("*") || statement.target().api().method().equals(requestMethod);
    }
}
