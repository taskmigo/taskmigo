package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateRoleRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Tag("feature/access")
class StatementApiIntegrationTest extends ApiIntegrationTestSupport {

    private final EffectiveStatementResolver statementResolver;
    private final JdbcTemplate jdbc;
    private final SubjectGrantAssignmentService grants;

    @LocalServerPort
    private int port;

    StatementApiIntegrationTest(
        EffectiveStatementResolver statementResolver,
        JdbcTemplate jdbc,
        SubjectGrantAssignmentService grants
    ) {
        this.statementResolver = statementResolver;
        this.jdbc = jdbc;
        this.grants = grants;
    }

    /**
     * Verifies that the public API persists and returns the canonical Statement representation.
     *
     * Given: a request Statement with an unconditional Embedded Language policy.
     * Expect: creation returns an id and listing exposes the canonical scope, target, and policy.
     */
    @Tag("testcase:ACCESS-TC-0041:CsXBVzJv")
    @Test
    @DisplayName("creates and lists a canonical statement")
    void shouldCreateAndListStatementWhenRequestIsValid() {
        // Arrange
        CreateStatementRequest request = new CreateStatementRequest(
            "users_read",
            "Read users",
            "allow",
            "request",
            new StatementTarget(new StatementApiTarget("GET", "/api/v0/users")),
            "return request.path == \"/api/v0/users\";"
        );

        // Act
        this.api().statements().create(request);
        String response = this.findStatement("users_read");

        // Assert
        assertThat(response)
            .contains("\"code\":\"users_read\"")
            .contains("\"method\":\"GET\"")
            .contains("\"scope\":\"REQUEST\"")
            .contains("return request.path == \\\"/api/v0/users\\\";");
    }

    /// Given: a UI Statement with a target pattern.
    /// Expect: it is created and listed with that target and no API target.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("creates and lists a UI statement")
    void shouldCreateAndListUiStatement() {
        // Arrange
        String code = "ui-" + compactUuid();
        CreateStatementRequest request = new CreateStatementRequest(
            code,
            null,
            "allow",
            "ui",
            StatementTarget.ofUi("people.*"),
            "return true;"
        );

        // Act
        this.api().statements().create(request);
        JsonNode listed = statement(this.findStatement(code), code);

        // Assert
        assertThat(listed.toString())
            .contains("\"scope\":\"UI\"")
            .contains("\"ui\":{\"resource\":\"people.*\",\"matches\":true}")
            .doesNotContain("\"method\"");
    }

    /// Given: a UI Statement with an API target, a request Statement with a UI target, a target that is no pattern and
    /// a target that names no part of the user interface.
    /// Expect: each is refused and nothing is stored.
    @Test
    @Tag("testcase:ACCESS-TC-0181:YCapDqLA")
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("refuses a statement whose target does not fit its scope")
    void shouldRefuseTargetThatDoesNotFitScope() {
        // Arrange
        StatementTarget apiTarget = new StatementTarget(new StatementApiTarget("GET", "/api/v0/users"));
        Map<String, StatementTarget> refused = Map.of(
            "ui",
            apiTarget,
            "request",
            StatementTarget.ofUi("tickets.*"),
            "object",
            new StatementTarget(apiTarget.api(), StatementTarget.ofUi("tickets.*").ui())
        );

        refused.forEach((scope, target) -> {
            String code = "misfit-" + compactUuid();

            // Act + Assert
            assertThatThrownBy(() ->
                this.api()
                    .statements()
                    .create(new CreateStatementRequest(code, null, "allow", scope, target, "return true;"))
            ).isInstanceOf(HttpClientErrorException.BadRequest.class);
            assertThat(
                this.jdbc.queryForObject("select count(*) from statements where code = ?", Integer.class, code)
            ).isZero();
        });
        String code = "misfit-" + compactUuid();
        assertThatThrownBy(() ->
            this.api()
                .statements()
                .create(
                    new CreateStatementRequest(
                        code,
                        null,
                        "allow",
                        "ui",
                        StatementTarget.ofUi("tickets.det*"),
                        "return true;"
                    )
                )
        )
            .isInstanceOf(HttpClientErrorException.BadRequest.class)
            .hasMessageContaining("target.ui.resource");
        String unknown = "unknown-" + compactUuid();
        assertThatThrownBy(() ->
            this.api()
                .statements()
                .create(
                    new CreateStatementRequest(
                        unknown,
                        null,
                        "allow",
                        "ui",
                        StatementTarget.ofUi("tickets.nothing"),
                        "return true;"
                    )
                )
        )
            .isInstanceOf(HttpClientErrorException.BadRequest.class)
            .hasMessageContaining("tickets.nothing");
        assertThat(
            this.jdbc.queryForObject("select count(*) from statements where code = ?", Integer.class, unknown)
        ).isZero();
    }

    /**
     * Verifies that the public API rejects a Statement with a blank required policy source.
     *
     * Given: a request Statement whose policy is an empty string.
     * Expect: creation fails with an unprocessable-content response because blank policy is structurally invalid.
     */
    @Test
    @DisplayName("rejects a statement when policy is blank")
    void shouldRejectStatementWhenPolicyIsBlank() {
        // Arrange
        CreateStatementRequest request = new CreateStatementRequest(
            "users_all",
            null,
            "allow",
            "request",
            new StatementTarget(new StatementApiTarget("GET", "/api/v0/users")),
            ""
        );

        // Act + Assert
        assertThatThrownBy(() -> this.api().statements().create(request))
            .isInstanceOf(HttpClientErrorException.UnprocessableContent.class)
            .hasMessageContaining("policy");
    }

    /**
     * Verifies the public API refuses a Statement that authorization cannot evaluate and stores nothing.
     *
     * Given: a Request Statement for GET /api/v0/users whose condition is "return request.method == ;".
     * Expect: creation returns HTTP 400 with DOMAIN_BAD_REQUEST and the error position, and no Statement has the code.
     */
    @Tag("testcase:ACCESS-TC-0042:Q8XrmtOo")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0012")
    @DisplayName("[#630] rejects a statement that authorization cannot evaluate")
    void shouldRejectStatementWhenAuthorizationCannotEvaluateIt() {
        // Arrange
        String code = "broken-" + UUID.randomUUID();
        CreateStatementRequest request = new CreateStatementRequest(
            code,
            null,
            "allow",
            "request",
            new StatementTarget(new StatementApiTarget("GET", "/api/v0/users")),
            "return request.method == ;"
        );

        // Act + Assert
        assertThatThrownBy(() -> this.api().statements().create(request)).isInstanceOfSatisfying(
            HttpClientErrorException.BadRequest.class,
            exception ->
                assertThat(exception.getResponseBodyAsString()).contains("DOMAIN_BAD_REQUEST", "line 1, column 26")
        );
        assertThat(
            this.jdbc.queryForObject("select count(*) from statements where code = ?", Integer.class, code)
        ).isZero();
    }

    /**
     * Verifies deletion removes the Statement and every direct assignment that references it.
     *
     * Given: one Statement assigned directly to a User and to a Role also assigned to that User.
     * Expect: deletion removes both bindings and the next effective-Statement resolution no longer contains it.
     */
    @Tag("testcase:ACCESS-TC-0044:kwz7P8hN")
    @Test
    @DisplayName("deletes a statement and removes its assignments")
    void shouldDeleteStatementAndAssignmentsWhenStatementExists() {
        // Arrange
        String code = "delete-" + UUID.randomUUID();
        UUID statement = this.api().statements().create(this.request(code));
        UUID role = this.api()
            .roles()
            .create(new CreateRoleRequest("DeleteStatementRole" + compactUuid(), null, Set.of()));
        this.api().roles().replaceStatements(role, Set.of(statement));
        String username = "statement-delete-" + compactUuid();
        UUID user = this.api()
            .users()
            .create(
                new CreateUserRequest(
                    username,
                    Set.of(username + "@example.com"),
                    "Test",
                    "User",
                    Set.of(role),
                    Set.of()
                )
            );
        DirectStatements.replace(this.grants, user, Set.of(statement));
        assertThat(this.statementResolver.resolve(user, AccessScope.INSTANCE))
            .extracting(effective -> effective.statement().id())
            .contains(statement);

        // Act
        this.api().statements().delete(statement);

        // Assert
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from role_statements where statement_id = ?",
                Integer.class,
                statement
            )
        ).isZero();
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from subject_statement_bindings where statement_id = ?",
                Integer.class,
                statement
            )
        ).isZero();
        assertThat(this.statementResolver.resolve(user, AccessScope.INSTANCE))
            .extracting(effective -> effective.statement().id())
            .doesNotContain(statement);
    }

    /**
     * Verifies deleting an unknown Statement preserves the public not-found contract.
     *
     * Given: a random Statement id that has never been persisted.
     * Expect: deletion returns HTTP 404 with the stable Statement-not-found message.
     */
    @Test
    @DisplayName("returns not found when deleting an unknown statement")
    void shouldReturnNotFoundWhenStatementDoesNotExist() {
        // Arrange
        UUID missing = UUID.randomUUID();

        // Act + Assert
        assertThatThrownBy(() -> this.api().statements().delete(missing)).isInstanceOfSatisfying(
            HttpClientErrorException.NotFound.class,
            exception -> assertThat(exception.getResponseBodyAsString()).contains("Statement not found")
        );
    }

    /**
     * Verifies Statement deletion remains protected by the normal API authentication boundary.
     *
     * Given: an existing Statement and a DELETE request with no Authorization header.
     * Expect: the request returns HTTP 401 and the Statement remains available afterwards.
     */
    @Test
    @DisplayName("rejects unauthenticated statement deletion")
    void shouldRejectStatementDeletionWhenCallerIsUnauthenticated() {
        // Arrange
        String code = "protected-delete-" + UUID.randomUUID();
        UUID statement = this.api().statements().create(this.request(code));
        RestClient unauthenticated = RestClient.create("http://localhost:" + this.port);

        // Act + Assert
        assertThatThrownBy(() ->
            unauthenticated
                .delete()
                .uri("/api/v0/statements/" + statement)
                .retrieve()
                .toBodilessEntity()
        ).isInstanceOf(HttpClientErrorException.Unauthorized.class);
        assertThat(this.findStatement(code)).contains("\"code\":\"" + code + "\"");
    }

    /**
     * Verifies that duplicate runtime Statement codes remain a stable client failure through the public API.
     *
     * Given: a Statement has already been created through the public API with a generated code.
     * Expect: creating another Statement with the same code returns HTTP 400 with the duplicate-code message.
     */
    @Tag("testcase:ACCESS-TC-0043:11wnL1oc")
    @Test
    @DisplayName("rejects duplicate statement codes as a client failure")
    void shouldReturnBadRequestWhenStatementCodeAlreadyExists() {
        // Arrange
        CreateStatementRequest request = this.request("duplicate-" + UUID.randomUUID());
        this.api().statements().create(request);

        // Act + Assert
        assertThatThrownBy(() -> this.api().statements().create(request)).isInstanceOfSatisfying(
            HttpClientErrorException.BadRequest.class,
            exception -> assertThat(exception.getResponseBodyAsString()).contains("Statement code already exists")
        );
    }

    /**
     * Verifies that the Statement collection uses the shared offset pagination contract.
     *
     * Given: two newly created Statements and a request for page 2 with one item per page.
     * Expect: the response reports page 2, page size 1, offset pagination, and a nonzero total item count.
     */
    @Test
    @DisplayName("lists statements with offset pagination")
    void shouldListStatementsWithOffsetPaginationWhenPageParametersAreProvided() {
        // Arrange
        this.api()
            .statements()
            .create(this.request("pagination-one-" + UUID.randomUUID()));
        this.api()
            .statements()
            .create(this.request("pagination-two-" + UUID.randomUUID()));

        // Act
        String response = this.api().get("/api/v0/statements?page=2&pageSize=1");

        // Assert
        assertThat(response)
            .contains("\"code\":\"resource.statement.listed\"")
            .contains("\"type\":\"offset\"")
            .contains("\"currentPage\":2")
            .contains("\"pageSize\":1")
            .contains("\"totalItems\":")
            .contains("\"totalPages\":");
    }

    private static String compactUuid() {
        return UUID.randomUUID().toString().replace("-", "");
    }

    private CreateStatementRequest request(String name) {
        return new CreateStatementRequest(
            name,
            null,
            "allow",
            "request",
            new StatementTarget(new StatementApiTarget("GET", "/api/v0/statements")),
            "return true;"
        );
    }

    private static JsonNode statement(String response, String code) {
        return JsonMapper.shared()
            .readTree(response)
            .path("data")
            .valueStream()
            .filter(each -> each.path("code").asString().equals(code))
            .findFirst()
            .orElseThrow();
    }

    private String findStatement(String name) {
        for (int page = 1; page <= 100; page++) {
            String response = this.api().get("/api/v0/statements?page=" + page + "&pageSize=100");
            if (response.contains("\"code\":\"" + name + "\"")) {
                return response;
            }
        }
        throw new AssertionError("Statement was not found in the paginated collection: " + name);
    }
}
