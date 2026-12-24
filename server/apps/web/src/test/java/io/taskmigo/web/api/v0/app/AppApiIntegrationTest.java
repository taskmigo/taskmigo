package io.taskmigo.web.api.v0.app;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

@Tag("requirement:WORKSPACE-UI-0002")
@Tag("issue:617")
class AppApiIntegrationTest extends ApiIntegrationTestSupport {

    private final SubjectGrantAssignmentService grants;
    private final UserService users;

    AppApiIntegrationTest(SubjectGrantAssignmentService grants, UserService users) {
        this.grants = grants;
        this.users = users;
    }

    /**
     * Verifies that Object Statements filter the apps in the response.
     *
     * Given: a User whose Object Allow covers every app, then the same User with a deny for every app except two.
     * Expect: all nine apps first, then only the two that remain visible.
     */
    @Test
    @DisplayName("filters the apps by object statements")
    void shouldFilterAppsWhenObjectStatementsRestrictVisibility() {
        assertThat(this.apps()).containsExactly(
            "tickets",
            "users",
            "groups",
            "ticketTypes",
            "ticketFields",
            "roles",
            "statements",
            "configuration",
            "audit"
        );

        this.withDeny("object", "object.code != \"tickets\" && object.code != \"groups\"", () ->
            assertThat(this.apps()).containsExactly("tickets", "groups")
        );
    }

    /**
     * Verifies that the app list has no exception from Request Authorization.
     *
     * Given: a User with a matching request deny.
     * Expect: the list is refused with HTTP 403.
     */
    @Test
    @DisplayName("refuses the app list when a request statement denies it")
    void shouldRefuseAppsWhenRequestStatementDenies() {
        this.withDeny("request", "return true;", () -> assertThat(this.api().getStatus("/api/v0/apps")).isEqualTo(403));
    }

    private List<String> apps() {
        return JsonMapper.builder()
            .build()
            .readTree(this.api().get("/api/v0/apps"))
            .path("data")
            .valueStream()
            .map(app -> app.path("code").asString())
            .toList();
    }

    private void withDeny(String scope, String policy, Runnable assertion) {
        UUID systemUserId = this.users.findForAuthentication("system").orElseThrow().id();
        UUID deny = this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    "apps-" + UUID.randomUUID(),
                    null,
                    "deny",
                    scope,
                    new StatementTarget(new StatementApiTarget("GET", "/api/v0/apps")),
                    policy
                )
            );
        DirectStatements.replace(this.grants, systemUserId, List.of(deny));
        try {
            assertion.run();
        } finally {
            DirectStatements.replace(this.grants, systemUserId, List.of());
        }
    }
}
