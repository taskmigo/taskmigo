package io.taskmigo.web.security.objectauthorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.request.application.service.StatementArtifactFactory;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.StatementTargetPathMatcher;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestConstructor;

@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@Tag("feature/access")
@Tag("feature/people")
class ObjectAuthorizationRouteIntegrationTest extends ApiIntegrationTestSupport {

    private final ObjectAuthorizationTargetResolver resolver;
    private final EffectiveStatementResolver statements;
    private final UserService users;

    ObjectAuthorizationRouteIntegrationTest(
        ObjectAuthorizationTargetResolver resolver,
        EffectiveStatementResolver statements,
        UserService users
    ) {
        this.resolver = resolver;
        this.statements = statements;
        this.users = users;
    }

    @Test
    @DisplayName("compiles the managed User self-delete policy against the runtime operation route")
    void shouldCompileUserSelfDeletePolicyAgainstRuntimeOperationRoute() {
        String target = "/api/v0/users/.*";
        StatementTargetPathMatcher matcher = StatementTargetPathMatcher.compile(target);

        assertThat(this.resolver.applicable("DELETE", matcher))
            .extracting(QuerySchemaView::operation)
            .containsExactly("identity.users.delete");

        StatementInfo denyRetained = new StatementInfo(
            UUID.randomUUID(),
            "user_delete_deny_self",
            null,
            Effect.DENY,
            Scope.OBJECT,
            new TargetInfo(new ApiInfo("DELETE", target)),
            "object.id == principal.id"
        );
        StatementArtifactFactory factory = new StatementArtifactFactory(this.resolver);

        assertThatCode(() ->
            factory.build(
                List.of(new EffectiveStatement(denyRetained)),
                "DELETE",
                "/api/v0/users/" + UUID.randomUUID(),
                QueryFieldContext.empty()
            )
        ).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("compiles every effective System User statement for a User delete request")
    void shouldCompileEveryEffectiveSystemStatementForUserDelete() {
        UUID systemUserId = this.users.findForAuthentication("system").orElseThrow().id();
        String requestPath = "/api/v0/users/" + UUID.randomUUID();
        StatementArtifactFactory factory = new StatementArtifactFactory(this.resolver);
        List<EffectiveStatement> effective = this.statements.resolve(systemUserId, AccessScope.INSTANCE);

        assertThat(effective).isNotEmpty();
        for (EffectiveStatement statement : effective) {
            assertThatCode(() -> factory.build(List.of(statement), "DELETE", requestPath, QueryFieldContext.empty()))
                .as("effective Statement %s", statement.statement().code())
                .doesNotThrowAnyException();
        }
        assertThatCode(() -> factory.build(effective, "DELETE", requestPath, QueryFieldContext.empty()))
            .as("complete effective Statement set")
            .doesNotThrowAnyException();
    }

    @Test
    @Tag("requirement:USER-FR-0008")
    @DisplayName("compiles every effective System User statement for a User update request")
    void shouldCompileEveryEffectiveSystemStatementForUserUpdate() {
        UUID systemUserId = this.users.findForAuthentication("system").orElseThrow().id();
        String requestPath = "/api/v0/users/" + UUID.randomUUID();
        StatementArtifactFactory factory = new StatementArtifactFactory(this.resolver);
        List<EffectiveStatement> effective = this.statements.resolve(systemUserId, AccessScope.INSTANCE);

        assertThat(this.resolver.applicable("PATCH", StatementTargetPathMatcher.compile("/api/v0/users/.*")))
            .extracting(QuerySchemaView::operation)
            .containsExactly("identity.users.update");
        for (EffectiveStatement statement : effective) {
            assertThatCode(() -> factory.build(List.of(statement), "PATCH", requestPath, QueryFieldContext.empty()))
                .as("effective Statement %s", statement.statement().code())
                .doesNotThrowAnyException();
        }
        assertThatCode(() -> factory.build(effective, "PATCH", requestPath, QueryFieldContext.empty()))
            .as("complete effective Statement set")
            .doesNotThrowAnyException();
    }
}
