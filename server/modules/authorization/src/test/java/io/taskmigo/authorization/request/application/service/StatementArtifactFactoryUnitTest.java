package io.taskmigo.authorization.request.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.embeddedlanguage.AuthorizationCompilationProfile;
import io.taskmigo.authorization.object.AccessScopeFields;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.request.application.model.StatementExecutionArtifact;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.language.LanguageCompiler;
import io.taskmigo.query.QueryFieldContext;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/access")
class StatementArtifactFactoryUnitTest {

    private final StatementArtifactFactory factory = new StatementArtifactFactory(
        new LanguageCompiler(),
        ObjectAuthorizationTargetResolver.all(List.of())
    );

    @Test
    @DisplayName("recompiles authoritative statements without cache reuse")
    void shouldRecompileAuthoritativeStatementWithoutCacheReuse() {
        EffectiveStatement statement = effective(statement(UUID.randomUUID(), Effect.ALLOW, "/api/v0/users"));
        StatementExecutionArtifact first = this.factory
            .build(List.of(statement), "GET", "/api/v0/users", QueryFieldContext.empty())
            .getFirst();
        StatementExecutionArtifact second = this.factory
            .build(List.of(statement), "GET", "/api/v0/users", QueryFieldContext.empty())
            .getFirst();
        assertThat(second.policy()).isNotSameAs(first.policy());
        assertThat(second.pathMatcher()).isNotSameAs(first.pathMatcher());
    }

    @Test
    @DisplayName("compiles request statements with the request profile")
    void shouldCompileRequestStatementWithRequestProfile() {
        StatementExecutionArtifact artifact = this.factory
            .build(
                List.of(effective(statement(UUID.randomUUID(), Effect.ALLOW, "/api/v0/users"))),
                "GET",
                "/api/v0/users",
                QueryFieldContext.empty()
            )
            .getFirst();
        assertThat(artifact.policy().profileFingerprint()).isEqualTo(
            AuthorizationCompilationProfile.requestPolicy().fingerprint()
        );
    }

    @Test
    @DisplayName("compiles policies only after the statement target matches")
    void shouldCompileOnlyAfterTargetMatches() {
        StatementInfo invalid = new StatementInfo(
            UUID.randomUUID(),
            "invalid",
            null,
            Effect.ALLOW,
            Scope.REQUEST,
            new TargetInfo(new ApiInfo("GET", "/api/v0/admin")),
            "return request.method == ;"
        );
        EffectiveStatement effective = effective(invalid);
        assertThat(this.factory.build(List.of(effective), "GET", "/api/v0/users", QueryFieldContext.empty())).isEmpty();
        assertThatThrownBy(() ->
            this.factory.build(List.of(effective), "GET", "/api/v0/admin", QueryFieldContext.empty())
        )
            .isInstanceOf(AuthorizationException.class)
            .hasMessageContaining("Invalid Statement policy");
    }

    /// Verifies that requests do not pay for something that few conditions need.
    /// Given: a condition that does not read the body and one that does.
    /// Expect: only the second one makes the factory look for the lists that its target accepts.
    @Test
    @DisplayName("looks for the lists of a request only when the condition reads the body")
    void shouldLookForBodyListsOnlyWhenConditionReadsBody() {
        // Arrange
        List<String> asked = new ArrayList<>();
        StatementArtifactFactory lists = new StatementArtifactFactory(
            new LanguageCompiler(),
            ObjectAuthorizationTargetResolver.all(List.of()),
            (method, pathMatcher) -> {
                asked.add(pathMatcher.expression());
                return Set.of("roleIds");
            },
            AccessScopeFields.NONE
        );
        EffectiveStatement plain = effective(statement(UUID.randomUUID(), Effect.ALLOW, "/api/v0/.*"));
        EffectiveStatement reading = effective(
            new StatementInfo(
                UUID.randomUUID(),
                "reading",
                null,
                Effect.DENY,
                Scope.REQUEST,
                new TargetInfo(new ApiInfo("GET", "/api/v0/users")),
                "return request.body.roleIds != null;"
            )
        );

        // Act
        List<StatementExecutionArtifact> built = lists.build(
            List.of(plain, reading),
            "GET",
            "/api/v0/users",
            QueryFieldContext.empty()
        );

        // Assert
        assertThat(built).hasSize(2);
        assertThat(asked).containsExactly("/api/v0/users");
    }

    private static EffectiveStatement effective(StatementInfo statement) {
        return new EffectiveStatement(statement);
    }

    private static StatementInfo statement(UUID id, Effect effect, String path) {
        return new StatementInfo(
            id,
            "statement",
            null,
            effect,
            Scope.REQUEST,
            new TargetInfo(new ApiInfo("GET", path)),
            "return true;"
        );
    }
}
