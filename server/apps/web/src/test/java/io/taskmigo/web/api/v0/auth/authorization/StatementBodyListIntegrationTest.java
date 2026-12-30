package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateGroupRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateRoleRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.json.JsonMapper;

/// Checks the lists that a condition names in `request.body` against the operations of the real API.
@Tag("feature/access")
@Tag("feature/organizations")
class StatementBodyListIntegrationTest extends ApiIntegrationTestSupport {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final SubjectGrantAssignmentService grants;
    private final JdbcTemplate jdbc;

    StatementBodyListIntegrationTest(SubjectGrantAssignmentService grants, JdbcTemplate jdbc) {
        this.grants = grants;
        this.jdbc = jdbc;
    }

    /// Verifies that a condition can name only a list which every covered operation accepts.
    ///
    /// Given: misspelled lists, lists of other operations, inputs that are no lists of texts, and operations without
    /// input, for targets that name an operation, one person, Group or Role, a pattern of their ids, or several
    /// operations of which one does not accept the list.
    /// Expect: creation is refused with the name and its place, and nothing is stored.
    @Tag("testcase:ACCESS-TC-0284:ly9wDdC9")
    @Tag("testcase:ACCESS-TC-0285:XOm66UTj")
    @Tag("testcase:ACCESS-TC-0286:zTyWK5w4")
    @Tag("testcase:ACCESS-TC-0288:5gBQQdD9")
    @Tag("testcase:ACCESS-TC-0289:LtP7_TOt")
    @Tag("testcase:ACCESS-TC-0297:9wUzIYd1")
    @ParameterizedTest(name = "{0} {1} {2}")
    @CsvSource(
        delimiter = '|',
        value = {
            "POST   | /api/v0/users                                      | roleId",
            "POST   | /api/v0/users                                      | RoleIds",
            "POST   | /api/v0/roles                                      | groupIds",
            "PATCH  | /api/v0/users/0198b1c2-0000-7000-8000-00000000abcd  | roleId",
            "PATCH  | /api/v0/groups/0198b1c2-0000-7000-8000-00000000abcd | roleId",
            "PATCH  | /api/v0/roles/0198b1c2-0000-7000-8000-00000000abcd  | groupIds",
            "PATCH  | /api/v0/users/[^/]+                                | roleId",
            "PATCH  | /api/v0/groups/[0-9a-f-]+                          | roleId",
            "PATCH  | /api/v0/roles/.*                                   | groupIds",
            "'*'    | /api/v0/users                                      | roleIds",
            "GET    | /api/v0/users                                      | roleIds",
            "DELETE | /api/v0/groups/[^/]+                               | roleIds",
            "POST   | /api/v0/users                                      | username",
            "PATCH  | /api/v0/users/[^/]+                                | password",
            "POST   | /api/v0/tickets                                    | customFields",
            "POST   | /api/v0/missing                                    | roleIds",
            "POST   | '/api/v0/(users|groups|roles)'                     | groupIds",
            "PATCH  | '/api/v0/(users/[^/]+|roles/0198b1c2-0000-7000-8000-00000000abcd)' | groupIds",
            "PATCH  | '/api/v0/(users/[^/]+|tickets/[0-9]+)' | roleIds",
            "PATCH  | ^/api/v0/users/0198b1c2-0000-7000-8000-00000000abcd$ | roleId",
        }
    )
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("[#739] rejects a statement that names a list which the operation does not accept")
    void shouldRejectStatementWhenOperationDoesNotAcceptList(String method, String path, String list) {
        // Arrange
        String code = "unknown-list-" + UUID.randomUUID();

        // Act
        ResponseEntity<String> answer = this.create(code, method, path, "return request.body." + list + " == null;");

        // Assert
        assertThat(answer.getStatusCode().value()).as(answer.getBody()).isEqualTo(400);
        assertThat(answer.getBody()).contains("request.body." + list + " (line 1, column 8)");
        assertThat(
            this.jdbc.queryForObject("select count(*) from statements where code = ?", Integer.class, code)
        ).isZero();
    }

    /// Verifies that every list which an operation accepts can decide its requests.
    ///
    /// Given: a Deny for requests that send a list with one entry, for each operation and list, where the target names
    /// the operation, one object or a pattern of ids.
    /// Expect: the Statement is stored, the request with the entry is refused, and the one with an empty list is not. A
    /// change of only the name, which leaves the list out, is not refused either.
    @Tag("testcase:ACCESS-TC-0290:7Vv8SFqC")
    @Tag("testcase:ACCESS-TC-0296:q3_XdLdM")
    @ParameterizedTest(name = "{0} {1} {2}")
    @CsvSource({
        "POST,  users,  /api/v0/users,              emails",
        "POST,  users,  /api/v0/users,              roleIds",
        "POST,  users,  /api/v0/(users|groups),     groupIds",
        "PATCH, users,  /api/v0/users/[^/]+,        emails",
        "PATCH, users,  /api/v0/users/ID,           roleIds",
        "PATCH, users,  /api/v0/users/.*,           groupIds",
        "POST,  groups, /api/v0/groups,             roleIds",
        "POST,  groups, /api/v0/groups,             groupIds",
        "PATCH, groups, /api/v0/groups/[0-9a-f-]+,   roleIds",
        "PATCH, groups, /api/v0/groups/ID,          groupIds",
        "POST,  roles,  /api/v0/roles,              roleIds",
        "POST,  roles,  /api/v0/roles,              statementIds",
        "PATCH, roles,  /api/v0/roles/ID,           roleIds",
        "PATCH, roles,  /api/v0/roles/[^/]+,        statementIds",
        "PATCH, roles,  /api/v0/roles/ID/statements, statementIds",
        "PATCH, users,  ^/api/v0/users/ID$,         roleIds",
        "PATCH, users,  /api/v0/(users|groups)/ID,  roleIds",
        "PATCH, users,  /api/v0/(users/ID|groups/0198b1c2-0000-7000-8000-00000000abcd), roleIds",
        "PATCH, groups, /api/v0/users/0198b1c2-0000-7000-8000-00000000abcd|/api/v0/groups/ID, groupIds",
    })
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("lets a statement judge every list of an operation")
    void shouldDecideRequestWhenStatementNamesList(String method, String kind, String target, String list) {
        // Arrange
        UUID object = this.object(kind);
        String entry = list.equals("emails") ? "someone@example.com" : UUID.randomUUID().toString();
        this.deny(method, target.replace("ID", object.toString()), list, entry);
        String path =
            "/api/v0/" +
            kind +
            (method.equals("PATCH") ? "/" + object : "") +
            (target.endsWith("/statements") ? "/statements" : "");

        // Act
        ResponseEntity<String> refused = this.api().send(
            HttpMethod.valueOf(method),
            path,
            Map.of(),
            body(method, kind, list, List.of(entry))
        );
        ResponseEntity<String> accepted = this.api().send(
            HttpMethod.valueOf(method),
            path,
            Map.of(),
            body(
                method,
                kind,
                list,
                kind.equals("users") && list.equals("groupIds") ? List.of(this.global()) : List.of()
            )
        );

        // Assert
        assertThat(refused.getStatusCode().value()).as(refused.getBody()).isEqualTo(403);
        assertThat(accepted.getStatusCode().is2xxSuccessful()).as(accepted.getBody()).isTrue();
        if (method.equals("PATCH") && !path.endsWith("/statements")) {
            String name = kind.equals("users") ? "firstName" : "displayName";
            ResponseEntity<String> renamed = this.api().send(
                HttpMethod.PATCH,
                path,
                Map.of(),
                JSON.writeValueAsString(Map.of(name, "Renamed"))
            );
            assertThat(renamed.getStatusCode().value()).as(renamed.getBody()).isEqualTo(200);
        }
    }

    /// Verifies that a condition can name the administrators of a new Organization.
    ///
    /// Given: a Deny for new Organizations that have one certain person as an administrator.
    /// Expect: naming this person is refused, and naming another person creates the Organization.
    @Tag("testcase:ACCESS-TC-0299:GFa4AEIa")
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @Test
    @DisplayName("lets a statement judge the administrators of a new organization")
    void shouldDecideRequestWhenStatementNamesAdministrator() {
        // Arrange
        UUID kept = this.object("users");
        UUID other = this.object("users");
        this.deny("POST", "/api/v0/organizations", "administratorIds", kept.toString());

        // Act
        ResponseEntity<String> refused = this.organization(kept);
        ResponseEntity<String> accepted = this.organization(other);

        // Assert
        assertThat(refused.getStatusCode().value()).as(refused.getBody()).isEqualTo(403);
        assertThat(accepted.getStatusCode().is2xxSuccessful()).as(accepted.getBody()).isTrue();
    }

    private ResponseEntity<String> organization(UUID administrator) {
        String key = "ORG" + UUID.randomUUID().toString().substring(0, 5).toUpperCase(Locale.ROOT);
        return this.api().send(
            HttpMethod.POST,
            "/api/v0/organizations",
            Map.of(),
            JSON.writeValueAsString(Map.of("key", key, "name", key, "administratorIds", List.of(administrator)))
        );
    }

    /// Refuses the requests whose list has the entry.
    private void deny(String method, String target, String list, String entry) {
        ResponseEntity<String> created = this.create(
            "known-list-" + UUID.randomUUID(),
            method,
            target,
            "return request.body." + list + " != null && \"" + entry + "\" in request.body." + list + ";"
        );
        assertThat(created.getStatusCode().value()).as(created.getBody()).isEqualTo(201);
        DirectStatements.replace(
            this.grants,
            this.systemUserId(),
            List.of(UUID.fromString(JSON.readTree(created.getBody()).path("data").path("id").asString()))
        );
    }

    private ResponseEntity<String> create(String code, String method, String path, String policy) {
        return this.api().send(
            HttpMethod.POST,
            "/api/v0/statements",
            Map.of(),
            JSON.writeValueAsString(
                Map.of(
                    "code",
                    code,
                    "effect",
                    "deny",
                    "scope",
                    "request",
                    "target",
                    Map.of("api", Map.of("method", method, "path", path)),
                    "policy",
                    policy
                )
            )
        );
    }

    private static String body(String method, String kind, String list, List<String> entries) {
        String name = "new-" + UUID.randomUUID();
        if (method.equals("PATCH")) {
            return JSON.writeValueAsString(Map.of(list, entries));
        }
        return JSON.writeValueAsString(
            kind.equals("users")
                ? Map.of("username", name, "firstName", "New", "lastName", "Person", list, entries)
                : Map.of("code", name, "displayName", "New", list, entries)
        );
    }

    private UUID object(String kind) {
        String name = "existing-" + UUID.randomUUID();
        return switch (kind) {
            case "users" -> this.api()
                .users()
                .create(new CreateUserRequest(name, Set.of(), "Some", "Person", Set.of(), Set.of()));
            case "groups" -> this.api()
                .groups()
                .create(new CreateGroupRequest(name, null, Set.of(), Set.of()));
            default -> this.api()
                .roles()
                .create(new CreateRoleRequest(name, null, Set.of()));
        };
    }

    /// Nobody can leave the Global Group, so the shortest list of Groups for a person names it.
    private String global() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select id::text from groups where code = 'global'", String.class)
        );
    }

    private UUID systemUserId() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );
    }
}
