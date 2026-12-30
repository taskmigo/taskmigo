package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateRoleRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.HttpClientErrorException;

@Tag("feature/access")
@Tag("feature/audit")
class RoleApiIntegrationTest extends ApiIntegrationTestSupport {

    private final RoleService access;
    private final JdbcTemplate jdbc;

    RoleApiIntegrationTest(RoleService access, JdbcTemplate jdbc) {
        this.access = access;
        this.jdbc = jdbc;
    }

    @Tag("testcase:ACCESS-TC-0047:eYxRVoKy")
    @Test
    @DisplayName("creates a role with unique child roles")
    void shouldCreateRoleWithUniqueChildRolesWhenChildRolesAreProvided() {
        String childCode = uniqueRoleName("ChildRole");
        UUID child = this.access.createRole(AccessScope.INSTANCE, childCode, childCode, null, Set.of());
        String grandchildCode = uniqueRoleName("Grandchild");
        UUID grandchild = this.access.createRole(AccessScope.INSTANCE, grandchildCode, grandchildCode, null, Set.of());
        this.access.setChildRoles(AccessScope.INSTANCE, child, Set.of(grandchild));

        UUID created = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("ParentRole"), null, List.of(child, child)));

        assertThat(this.access.descendantRoles(created))
            .extracting(RoleInfo::id)
            .containsExactlyElementsOf(List.of(child, grandchild).stream().sorted().toList());
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from role_hierarchy where parent_role_id = ? and child_role_id = ?",
                Integer.class,
                created,
                child
            )
        ).isEqualTo(1);
    }

    @Test
    @DisplayName("creates a role without child roles")
    void shouldCreateRoleWhenChildRolesAreOmitted() {
        UUID created = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("LeafRole"), null, null));

        assertThat(this.access.descendantRoles(created)).isEmpty();
    }

    /**
     * Verifies that duplicate runtime Role codes are reported as a stable conflict instead of a persistence failure.
     *
     * Given: a Role has already been created through the public API with a generated code.
     * Expect: creating another Role with the same code returns HTTP 409 and a domain conflict message.
     */
    @Tag("testcase:ACCESS-TC-0047:eYxRVoKy")
    @Test
    @DisplayName("rejects duplicate role codes with a conflict")
    void shouldReturnConflictWhenRoleCodeAlreadyExists() {
        // Arrange
        String code = uniqueRoleName("DuplicateRole");
        CreateRoleRequest request = new CreateRoleRequest(code, null, null);
        this.api().roles().create(request);

        // Act + Assert
        assertThatThrownBy(() -> this.api().roles().create(request)).isInstanceOfSatisfying(
            HttpClientErrorException.Conflict.class,
            exception -> assertThat(exception.getResponseBodyAsString()).contains("Role code already exists")
        );
    }

    @Tag("testcase:ACCESS-TC-0048:lXEeyMon")
    @Test
    @DisplayName("rejects a role with an unknown child without persisting it")
    void shouldRollBackRoleCreationWhenChildRoleIsUnknown() {
        Integer before = this.jdbc.queryForObject("select count(*) from roles", Integer.class);

        assertThatThrownBy(() ->
            this.api()
                .roles()
                .create(new CreateRoleRequest(uniqueRoleName("InvalidParent"), null, List.of(UUID.randomUUID())))
        ).isInstanceOfSatisfying(HttpClientErrorException.BadRequest.class, exception ->
            assertThat(exception.getResponseBodyAsString()).contains("One or more child Roles do not exist")
        );

        assertThat(this.jdbc.queryForObject("select count(*) from roles", Integer.class)).isEqualTo(before);
    }

    @Test
    @DisplayName("lists roles with offset pagination")
    void shouldListRolesWithOffsetPaginationWhenNoFiltersAreProvided() {
        String firstCode = uniqueRoleName("OffsetRoleOne");
        String secondCode = uniqueRoleName("OffsetRoleTwo");
        this.access.createRole(AccessScope.INSTANCE, firstCode, firstCode, null, Set.of());
        this.access.createRole(AccessScope.INSTANCE, secondCode, secondCode, null, Set.of());

        String response = this.api().get("/api/v0/roles?page=2&pageSize=1");

        assertThat(response)
            .contains("\"code\":\"resource.role.listed\"")
            .contains("\"type\":\"offset\"")
            .contains("\"currentPage\":2")
            .contains("\"pageSize\":1")
            .contains("\"totalItems\":")
            .contains("\"totalPages\":");
    }

    @Test
    @DisplayName("replaces a role's direct statements")
    void shouldReplaceRoleStatementsWhenAssignmentsAreProvided() {
        UUID role = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("StatementRole"), null, Set.of()));
        UUID first = this.createStatement("role-first-" + UUID.randomUUID());
        UUID second = this.createStatement("role-second-" + UUID.randomUUID());

        this.api()
            .roles()
            .replaceStatements(role, List.of(first, first, second));
        this.api().roles().replaceStatements(role, List.of(second));

        assertThat(
            this.jdbc.queryForList(
                "select statement_id from role_statements where role_id = ? order by statement_id",
                UUID.class,
                role
            )
        ).containsExactly(second);
    }

    @Tag("testcase:ACCESS-TC-0048:lXEeyMon")
    @Test
    @DisplayName("rejects unknown role statements without changing assignments")
    void shouldPreserveRoleStatementsWhenStatementIsUnknown() {
        UUID role = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("InvalidStatementRole"), null, Set.of()));
        UUID statement = this.createStatement("role-existing-" + UUID.randomUUID());
        this.api().roles().replaceStatements(role, List.of(statement));

        assertThatThrownBy(() ->
            this.api().roles().replaceStatements(role, List.of(UUID.randomUUID()))
        ).isInstanceOfSatisfying(HttpClientErrorException.BadRequest.class, exception ->
            assertThat(exception.getResponseBodyAsString()).contains("One or more Statements do not exist")
        );

        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from role_statements where role_id = ? and statement_id = ?",
                Integer.class,
                role,
                statement
            )
        ).isEqualTo(1);
    }

    /**
     * Verifies that an update replaces the requested parts of a Role and that the details show the result.
     *
     * Given: a Role with one child and one Statement, and an update with a new name and other links.
     * Expect: the details keep the code, show the new values and links only, without Statement conditions, and one
     * UPDATE is audited.
     */
    @Tag("testcase:ACCESS-TC-0049:qd2Q7mVP")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0017")
    @DisplayName("updates a role and shows its direct and inherited statements")
    void shouldReplaceProfileAndLinksWhenRoleIsUpdated() {
        // Arrange
        UUID oldChild = this.createRole("OldChild", Set.of());
        UUID newChild = this.createRole("NewChild", Set.of());
        UUID oldStatement = this.createStatement("role-old-" + UUID.randomUUID());
        UUID inheritedStatement = this.createStatement("role-inherited-" + UUID.randomUUID());
        UUID newStatement = this.createStatement("role-new-" + UUID.randomUUID());
        this.api().roles().replaceStatements(newChild, List.of(inheritedStatement));
        String code = uniqueRoleName("UpdatedRole");
        UUID id = this.access.createRole(AccessScope.INSTANCE, code, "Before", "Kept text", Set.of(oldChild));
        this.api().roles().replaceStatements(id, List.of(oldStatement));

        // Act
        this.api().patchJson(
            "/api/v0/roles/" + id,
            """
            {"displayName":" After ","roleIds":["%s"],"statementIds":["%s"]}
            """.formatted(newChild, newStatement)
        );

        // Assert
        String details = this.api().get("/api/v0/roles/" + id);
        assertThat(details)
            .contains("\"code\":\"" + code + "\"")
            .contains("\"displayName\":\"After\"")
            .contains("\"description\":\"Kept text\"")
            .contains("\"managed\":false")
            .contains("\"assigned\":[{\"id\":\"" + newChild + "\"")
            .contains("\"assigned\":[{\"id\":\"" + newStatement + "\"")
            .contains("\"inherited\":[{\"id\":\"" + inheritedStatement + "\"")
            .contains("\"effect\":\"ALLOW\"")
            .doesNotContain("return true;", oldChild.toString(), oldStatement.toString());
        // #702: Giving the Role its first Statement was a change of its own.
        assertThat(this.auditedOperations(id)).containsExactly("UPDATE", "UPDATE");
    }

    /**
     * Verifies that a rejected update leaves the whole Role unchanged.
     *
     * Given: a Role and its parent, and an update that renames the Role and makes the parent its child.
     * Expect: HTTP 400, and neither the name nor the hierarchy changed.
     */
    @Tag("testcase:ACCESS-TC-0049:qd2Q7mVP")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0017")
    @DisplayName("rolls back an update that would create a cycle")
    void shouldRollBackUpdateWhenHierarchyWouldContainCycle() {
        // Arrange
        UUID id = this.createRole("CycleChild", Set.of());
        UUID parent = this.createRole("CycleParent", Set.of(id));

        // Act + Assert
        assertThatThrownBy(() ->
            this.api().patchJson(
                "/api/v0/roles/" + id,
                "{\"displayName\":\"Changed\",\"roleIds\":[\"" + parent + "\"]}"
            )
        ).isInstanceOf(HttpClientErrorException.BadRequest.class);
        assertThat(this.api().get("/api/v0/roles/" + id)).doesNotContain("Changed", parent.toString());
        assertThat(this.auditedOperations(id)).isEmpty();
    }

    /**
     * Verifies that deleting a Role removes only the Role and its links.
     *
     * Given: a Role with a parent, a child, a Statement and one person who is assigned it.
     * Expect: the Role reads as HTTP 404, the person and parent no longer have it, and child and Statement remain.
     */
    @Tag("testcase:ACCESS-TC-0052:eUB2MMwh")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0018")
    @DisplayName("deletes a role with its links and keeps what it linked")
    void shouldRemoveOnlyRoleAndLinksWhenRoleIsDeleted() {
        // Arrange
        UUID child = this.createRole("KeptChild", Set.of());
        UUID id = this.createRole("DeletedRole", Set.of(child));
        UUID parent = this.createRole("KeptParent", Set.of(id));
        UUID statement = this.createStatement("role-kept-" + UUID.randomUUID());
        this.api().roles().replaceStatements(id, List.of(statement));
        String username = "holder-" + UUID.randomUUID().toString().replace("-", "");
        UUID holder = this.api()
            .users()
            .create(new CreateUserRequest(username, Set.of(), "Test", "User", Set.of(id), Set.of()));

        // Act
        this.api().roles().delete(id);

        // Assert
        assertThat(this.api().getStatus("/api/v0/roles/" + id)).isEqualTo(404);
        assertThat(this.api().getStatus("/api/v0/roles/" + child)).isEqualTo(200);
        assertThat(this.api().get("/api/v0/roles/" + parent)).doesNotContain(id.toString());
        assertThat(this.api().get("/api/v0/users/" + holder)).doesNotContain(id.toString(), child.toString());
        assertThat(
            this.jdbc.queryForObject("select count(*) from statements where id = ?", Integer.class, statement)
        ).isEqualTo(1);
        // #702: Giving the Role its Statement was a change of its own.
        assertThat(this.auditedOperations(id)).containsExactly("UPDATE", "DELETE");
    }

    /**
     * Verifies that an installed Role is read-only over HTTP.
     *
     * Given: a Role that provisioning installed.
     * Expect: its details say that it is managed, PATCH and DELETE return HTTP 409, and it still exists unchanged.
     */
    @Tag("testcase:ACCESS-TC-0052:eUB2MMwh")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0018")
    @DisplayName("refuses to change or delete an installed role")
    void shouldReturnConflictWhenInstalledRoleIsChangedOrDeleted() {
        // Arrange
        UUID id = Objects.requireNonNull(
            this.jdbc.queryForObject("select id from roles where managed and code = 'system-operator'", UUID.class)
        );
        assertThat(this.api().get("/api/v0/roles/" + id)).contains("\"managed\":true");

        // Act + Assert
        assertThatThrownBy(() ->
            this.api().patchJson("/api/v0/roles/" + id, "{\"displayName\":\"Changed\"}")
        ).isInstanceOf(HttpClientErrorException.Conflict.class);
        assertThatThrownBy(() -> this.api().roles().delete(id)).isInstanceOf(HttpClientErrorException.Conflict.class);
        assertThat(this.api().get("/api/v0/roles/" + id)).contains("\"displayName\":\"System Operator\"");
    }

    /**
     * Verifies that nobody changes over HTTP what an installed Role allows.
     *
     * Given: an installed Role and a custom Role that share a Statement.
     * Expect: replacing its Statements with none, with others or with the same ones, also through its profile, deleting
     * the shared Statement, and creating a Statement for both Roles are refused with HTTP 409. No Statement was stored,
     * and both Roles have what they had.
     */
    @Tag("testcase:ACCESS-TC-0053:NQZZ5b4R")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0018")
    @DisplayName("[#690] refuses every change of what an installed role allows")
    void shouldReturnConflictWhenPermissionsOfInstalledRoleAreChanged() {
        // Arrange
        UUID installed = Objects.requireNonNull(
            this.jdbc.queryForObject("select id from roles where managed and code = 'system-operator'", UUID.class)
        );
        UUID shared = Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select statement_id from role_statements where role_id = ? order by statement_id limit 1",
                UUID.class,
                installed
            )
        );
        UUID custom = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("Custom"), null, null));
        this.api().roles().replaceStatements(custom, List.of(shared));
        String same = this.statementsOf(installed);
        List<String> before = this.assignments();
        String replace = "/api/v0/roles/" + installed + "/statements";
        String draft = """
        {"code":"installed_change","statement":{"effect":"allow","scope":"request","method":"GET",
        "path":"/api/v0/groups","policy":"return true;","roleIds":["%s","%s"]}}
        """.formatted(custom, installed);

        // Act
        List<Integer> statuses = List.of(
            this.status(HttpMethod.PATCH, replace, "{\"statementIds\":[]}"),
            this.status(HttpMethod.PATCH, replace, "{\"statementIds\":[\"" + shared + "\"]}"),
            this.status(HttpMethod.PATCH, replace, "{\"statementIds\":" + same + "}"),
            this.status(HttpMethod.PATCH, "/api/v0/roles/" + installed, "{\"statementIds\":[]}"),
            this.status(HttpMethod.DELETE, "/api/v0/statements/" + shared, null),
            this.status(HttpMethod.POST, "/api/v0/statement-playground/statements", draft)
        );

        // Assert
        assertThat(statuses).hasSize(6).containsOnly(409);
        assertThat(this.assignments()).isEqualTo(before);
        assertThat(
            this.jdbc.queryForObject("select count(*) from statements where code = 'installed_change'", Integer.class)
        ).isZero();
    }

    /**
     * Verifies that a Role is created together with its Statements.
     *
     * Given: a creation request with one existing and then one unknown Statement.
     * Expect: the first Role has the Statement and a CREATE event; the second is refused with HTTP 400 and not stored.
     */
    @Tag("testcase:ACCESS-TC-0047:eYxRVoKy")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0009")
    @DisplayName("creates a role with statements as one change")
    void shouldCreateRoleWithStatementsWhenStatementsExist() {
        // Arrange
        UUID statement = this.createStatement("role-created-" + UUID.randomUUID());
        String code = uniqueRoleName("WithStatement");
        String refused = uniqueRoleName("Refused");
        String body = "{\"code\":\"%s\",\"displayName\":\"Created\",\"statementIds\":[\"%s\"]}";

        // Act
        this.api().postJson("/api/v0/roles", body.formatted(code, statement));

        // Assert
        UUID id = Objects.requireNonNull(
            this.jdbc.queryForObject("select id from roles where code = ?", UUID.class, code)
        );
        assertThat(this.api().get("/api/v0/roles/" + id)).contains(statement.toString());
        assertThat(this.auditedOperations(id)).containsExactly("CREATE");
        assertThatThrownBy(() ->
            this.api().postJson("/api/v0/roles", body.formatted(refused, UUID.randomUUID()))
        ).isInstanceOf(HttpClientErrorException.BadRequest.class);
        assertThat(
            this.jdbc.queryForObject("select count(*) from roles where code = ?", Integer.class, refused)
        ).isZero();
    }

    private UUID createRole(String prefix, Set<UUID> childIds) {
        String code = uniqueRoleName(prefix);
        return this.access.createRole(AccessScope.INSTANCE, code, code, null, childIds);
    }

    private List<@Nullable String> auditedOperations(UUID id) {
        return this.jdbc.queryForList(
            "select operation from audit_logs where entity_type = 'role' and entity_id = ? order by occurred_at",
            String.class,
            id.toString()
        );
    }

    private UUID createStatement(String name) {
        return this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    name,
                    null,
                    "allow",
                    "request",
                    new StatementTarget(new StatementApiTarget("GET", "/api/v0/roles")),
                    "return true;"
                )
            );
    }

    private static String uniqueRoleName(String prefix) {
        return prefix + UUID.randomUUID().toString().replace("-", "");
    }

    private int status(HttpMethod method, String path, @Nullable String json) {
        return this.api().send(method, path, Map.of(), json).getStatusCode().value();
    }

    /// Returns the Statements of a Role as a JSON array.
    private String statementsOf(UUID role) {
        return this.jdbc
            .queryForList("select statement_id::text from role_statements where role_id = ?", String.class, role)
            .stream()
            .map(Objects::requireNonNull)
            .collect(Collectors.joining("\",\"", "[\"", "\"]"));
    }

    private List<String> assignments() {
        return this.jdbc
            .queryForList("select role_id || ' ' || statement_id from role_statements order by 1", String.class)
            .stream()
            .map(Objects::requireNonNull)
            .toList();
    }
}
