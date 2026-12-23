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
import io.taskmigo.query.QuerySchemaView;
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
            if (!methodMatches(statement, requestMethod)) {
                continue;
            }
            StatementTargetPathMatcher pathMatcher = pathMatcher(statement);
            if (!pathMatcher.matches(requestPath)) {
                continue;
            }
            CompiledSource policy = this.compile(statement, pathMatcher);
            result.add(new StatementExecutionArtifact(statement, policy, pathMatcher));
        }
        return List.copyOf(result);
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
        if (scope == Scope.REQUEST) {
            return AuthorizationEmbeddedLanguageSchemas.request();
        }
        List<QuerySchemaView> applicable = this.targetResolver.applicable(method, pathMatcher);
        return AuthorizationEmbeddedLanguageSchemas.object(applicable);
    }

    private static CompilationProfile profile(Scope scope) {
        return switch (scope) {
            case REQUEST -> AuthorizationCompilationProfile.requestPolicy();
            case OBJECT -> AuthorizationCompilationProfile.objectPolicy();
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
