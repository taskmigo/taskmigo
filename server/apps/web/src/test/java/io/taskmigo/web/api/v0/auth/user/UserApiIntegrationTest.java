package io.taskmigo.web.api.v0.auth.user;

import static io.taskmigo.web.api.v0.testing.ApiFailures.assertFailure;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectRoleQueryService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateGroupRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateRoleRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.HttpClientErrorException;

@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/people")
class UserApiIntegrationTest extends ApiIntegrationTestSupport {

    private final RoleService access;
    private final GroupService groups;
    private final UserService users;
    private final SubjectGrantAssignmentService grants;
    private final EffectiveStatementResolver statementResolver;
    private final SubjectRoleQueryService effectiveRoles;
    private final JdbcTemplate jdbc;

    UserApiIntegrationTest(
        RoleService access,
        GroupService groups,
        UserService users,
        SubjectGrantAssignmentService grants,
        EffectiveStatementResolver statementResolver,
        SubjectRoleQueryService effectiveRoles,
        JdbcTemplate jdbc
    ) {
        this.access = access;
        this.groups = groups;
        this.users = users;
        this.grants = grants;
        this.statementResolver = statementResolver;
        this.effectiveRoles = effectiveRoles;
        this.jdbc = jdbc;
    }

    @Test
    @DisplayName("lists users with offset pagination")
    void shouldListUsersWithOffsetPaginationWhenPageParametersAreProvided() {
        String response = this.api().get("/api/v0/users?page=1&pageSize=1");

        assertThat(response)
            .contains("\"code\":\"resource.user.listed\"")
            .contains("\"type\":\"offset\"")
            .contains("\"currentPage\":1")
            .contains("\"pageSize\":1")
            .contains("\"totalItems\":")
            .contains("\"totalPages\":");
    }

    /**
     * Verifies that runtime User creation normalizes accepted profile values through the public API.
     *
     * Given: username and name values padded with whitespace plus one email supplied with different casing.
     * Expect: the created User contains trimmed profile values, one lowercase email, and the normalized display name.
     */
    @Tag("testcase:PEOPLE-TC-0001:A-Nlv_hQ")
    @Test
    @DisplayName("normalizes user profile and email values")
    void shouldNormalizeUserProfileWhenCreatingThroughApi() {
        // Arrange
        String username = "normalized-" + UUID.randomUUID().toString().replace("-", "");
        CreateUserRequest request = new CreateUserRequest(
            "  " + username + "  ",
            Set.of(username.toUpperCase() + "@EXAMPLE.COM", username + "@example.com"),
            "  Test  ",
            "  User  ",
            Set.of(),
            Set.of()
        );

        // Act
        UUID id = this.api().users().create(request);
        var created = this.users.require(id);

        // Assert
        assertThat(created.username()).isEqualTo(username);
        assertThat(created.firstName()).isEqualTo("Test");
        assertThat(created.lastName()).isEqualTo("User");
        assertThat(created.emails()).containsExactly(username + "@example.com");
        assertThat(created.displayName()).isEqualTo("Test User");
    }

    /**
     * Verifies that the reserved system username cannot be used by ordinary runtime User creation.
     *
     * Given: a public create-User request whose username is exactly `system`.
     * Expect: the API returns HTTP 400 and does not persist another User.
     */
    @Tag("testcase:PEOPLE-TC-0002:PM73_Voy")
    @Test
    @DisplayName("rejects the reserved system username")
    void shouldRejectReservedSystemUsernameWhenCreatingThroughApi() {
        // Arrange
        Integer before = this.jdbc.queryForObject("select count(*) from users", Integer.class);
        CreateUserRequest request = new CreateUserRequest(
            "system",
            Set.of("reserved-system@example.com"),
            "Reserved",
            "User",
            Set.of(),
            Set.of()
        );

        // Act + Assert
        assertThatThrownBy(() -> this.api().users().create(request)).isInstanceOf(
            HttpClientErrorException.BadRequest.class
        );
        assertThat(this.jdbc.queryForObject("select count(*) from users", Integer.class)).isEqualTo(before);
    }

    @Test
    @DisplayName("creates users with optional role and group assignments")
    void shouldCreateUsersWhenOptionalAssignmentsAreProvided() {
        UUID employee = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("EmployeeRole"), null, Set.of()));
        UUID developer = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("DeveloperRole"), null, Set.of(employee)));
        UUID engineering = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("Engineering"), null, Set.of(), Set.of(developer)));

        UUID noAssignments = this.create("none", Set.of(), Set.of());
        UUID withRoles = this.create("roles", List.of(developer, developer), Set.of());
        UUID withGroups = this.create("groups", Set.of(), List.of(engineering, engineering));
        UUID withBoth = this.create("both", Set.of(employee), Set.of(engineering));

        assertThat(this.effectiveRoles.effectiveRolesForPrincipal(noAssignments)).isEmpty();
        assertThat(this.effectiveRoles.effectiveRolesForPrincipal(withRoles))
            .extracting(RoleInfo::id)
            .containsExactlyElementsOf(List.of(employee, developer).stream().sorted().toList());
        assertThat(this.effectiveRoles.effectiveRolesForPrincipal(withGroups))
            .extracting(RoleInfo::id)
            .containsExactlyElementsOf(List.of(employee, developer).stream().sorted().toList());
        assertThat(this.effectiveRoles.effectiveRolesForPrincipal(withBoth))
            .extracting(RoleInfo::id)
            .containsExactlyElementsOf(List.of(employee, developer).stream().sorted().toList());
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from subject_role_bindings where subject_type = ? and subject_id = ?",
                Integer.class,
                "identity:user",
                withRoles
            )
        ).isEqualTo(1);
        assertThat(
            this.jdbc.queryForObject("select count(*) from group_members where user_id = ?", Integer.class, withGroups)
        ).isEqualTo(2);
    }

    @Tag("testcase:PEOPLE-TC-0003:B2BS06RB")
    @Test
    @Tag("requirement:USER-AC-0001")
    @DisplayName("rejects unknown assignments without persisting a user or an audit event")
    void shouldRollBackUserCreationWhenAssignmentsAreUnknown() {
        Integer before = this.jdbc.queryForObject("select count(*) from users", Integer.class);
        Integer auditedBefore = this.jdbc.queryForObject("select count(*) from audit_logs", Integer.class);

        assertThatThrownBy(() ->
            this.create("invalid-role", List.of(UUID.randomUUID()), Set.of())
        ).isInstanceOfSatisfying(HttpClientErrorException.BadRequest.class, exception -> {
            assertFailure(exception, HttpStatus.BAD_REQUEST, "DOMAIN_BAD_REQUEST");
            assertThat(exception.getResponseBodyAsString()).contains("One or more Roles do not exist");
        });
        assertThatThrownBy(() ->
            this.create("invalid-group", Set.of(), List.of(UUID.randomUUID()))
        ).isInstanceOfSatisfying(HttpClientErrorException.BadRequest.class, exception -> {
            assertFailure(exception, HttpStatus.BAD_REQUEST, "DOMAIN_BAD_REQUEST");
            assertThat(exception.getResponseBodyAsString()).contains("One or more Groups do not exist");
        });

        assertThat(this.jdbc.queryForObject("select count(*) from users", Integer.class)).isEqualTo(before);
        assertThat(this.jdbc.queryForObject("select count(*) from audit_logs", Integer.class)).isEqualTo(auditedBefore);
    }

    @Test
    @DisplayName("resolves hierarchy roles without inheriting ancestors")
    void shouldResolveEffectiveRolesWhenHierarchyContainsDirectAndGroupAssignments() {
        UUID roleB = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("Role_B"), null, Set.of()));
        UUID roleA = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("Role_A"), null, List.of(roleB)));
        UUID developer = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("DeveloperRole"), null, Set.of()));
        UUID backendDeveloper = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("BackendDeveloper"), null, List.of(developer)));
        UUID employee = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("EmployeeRole"), null, Set.of()));
        UUID backend = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("Backend"), null, Set.of(), List.of(backendDeveloper)));
        UUID engineering = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("Engineering"), null, List.of(backend), List.of(employee)));

        UUID user = this.create("hierarchy-user", List.of(roleA, roleA), List.of(engineering, engineering));
        UUID childRoleUser = this.create("child-role-user", List.of(roleB), Set.of());
        UUID backendUser = this.create("backend-user", Set.of(), List.of(backend));

        assertThat(this.effectiveRoles.effectiveRolesForPrincipal(user))
            .extracting(RoleInfo::id)
            .containsExactlyElementsOf(
                List.of(roleA, roleB, employee, backendDeveloper, developer).stream().sorted().toList()
            );
        assertThat(this.effectiveRoles.effectiveRolesForPrincipal(childRoleUser))
            .extracting(RoleInfo::id)
            .containsExactly(roleB);
        assertThat(this.effectiveRoles.effectiveRolesForPrincipal(backendUser))
            .extracting(RoleInfo::id)
            .containsExactlyElementsOf(List.of(backendDeveloper, developer).stream().sorted().toList());

        assertThatThrownBy(() ->
            this.access.setChildRoles(AccessScope.INSTANCE, roleB, Set.of(roleA))
        ).hasMessageContaining("Role hierarchy must be acyclic");
        assertThatThrownBy(() ->
            this.groups.setChildGroups(AccessScope.INSTANCE, backend, Set.of(engineering))
        ).hasMessageContaining("Group hierarchy must be acyclic");
        assertThat(this.effectiveRoles.effectiveRolesForPrincipal(user))
            .extracting(RoleInfo::id)
            .containsExactlyElementsOf(
                List.of(roleA, roleB, employee, backendDeveloper, developer).stream().sorted().toList()
            );
    }

    /**
     * Verifies that mixed direct and inherited User grants resolve without duplicate statements.
     *
     * Given: a User with direct statements plus role and group hierarchies that share one statement.
     * Expect: the effective statement set contains every reachable statement exactly once.
     */
    @Test
    @DisplayName("resolves direct and inherited statements without duplicates")
    void shouldResolveAllEffectiveStatementsWhenUserHasMixedAssignments() {
        // Arrange
        String inheritedRoleName = "inherited-role-" + UUID.randomUUID();
        String groupStatementName = "group-" + UUID.randomUUID();
        String directStatementName = "direct-" + UUID.randomUUID();
        String sharedStatementName = "shared-" + UUID.randomUUID();
        UUID inheritedRoleStatement = this.createStatement(inheritedRoleName);
        UUID groupStatement = this.createStatement(groupStatementName);
        UUID directStatement = this.createStatement(directStatementName);
        UUID sharedStatement = this.createStatement(sharedStatementName);

        UUID childRole = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("ChildRole"), null, Set.of()));
        UUID parentRole = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("ParentRole"), null, Set.of(childRole)));
        UUID groupRole = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("GroupRole"), null, Set.of()));
        this.api().roles().replaceStatements(childRole, List.of(inheritedRoleStatement, sharedStatement));
        this.api().roles().replaceStatements(parentRole, List.of(sharedStatement));
        this.api().roles().replaceStatements(groupRole, List.of(groupStatement));

        UUID nestedGroup = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("Nested"), null, Set.of(), Set.of()));
        UUID parentGroup = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("Parent group"), null, List.of(nestedGroup), Set.of()));
        this.groups.setRoles(AccessScope.INSTANCE, nestedGroup, Set.of(childRole, groupRole));
        UUID user = this.create("mixed-statements", List.of(parentRole), List.of(parentGroup));
        AuditContexts.run(
            AuditContext.system(
                "integration-fixture",
                AuditExecutor.test("web-test"),
                AuditCause.test("assign-statements")
            ),
            () ->
                this.grants.setStatements(
                    AccessScope.INSTANCE,
                    IdentitySubjects.user(user),
                    Set.of(directStatement, sharedStatement)
                )
        );

        // Act
        List<String> names = this.statementResolver
            .resolve(user, AccessScope.INSTANCE)
            .stream()
            .map(EffectiveStatement::statement)
            .map(StatementInfo::code)
            .toList();

        // Assert
        assertThat(names).containsExactlyInAnyOrder(
            inheritedRoleName,
            groupStatementName,
            directStatementName,
            sharedStatementName
        );
        assertThat(names).doesNotHaveDuplicates();
    }

    /**
     * Verifies that Object Authorization hides the reserved system User from the delete mutation target space.
     *
     * Given: the reserved system User and an authenticated caller otherwise allowed to delete Users.
     * Expect: DELETE returns HTTP 404 without exposing whether the protected User exists, and the User remains persisted.
     */
    @Tag("testcase:PEOPLE-TC-0032:lb-euaAh")
    @Test
    @DisplayName("hides the system user delete target through object authorization")
    void shouldReturnNotFoundForSystemUserDeletionThroughPolicy() {
        // Arrange
        UUID systemUserId = Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = ?", UUID.class, "system")
        );

        // Act + Assert
        assertThatThrownBy(() -> this.api().users().delete(systemUserId)).isInstanceOf(
            HttpClientErrorException.NotFound.class
        );
        assertThat(
            this.jdbc.queryForObject("select count(*) from users where id = ?", Integer.class, systemUserId)
        ).isOne();
    }

    /**
     * Verifies that a retained User is outside the authorized delete target space and its retention clock is immutable.
     *
     * Given: an active User deleted once through the public API with non-zero retention configured.
     * Expect: a second DELETE returns HTTP 404, retainedAt remains exactly unchanged, and the audit log still holds only
     * the creation and the first deletion.
     */
    @Tag("testcase:PEOPLE-TC-0031:FAJTG8HP")
    @Test
    @Tag("requirement:USER-RETENTION-FR-0002")
    @Tag("requirement:AUDIT-FR-0004")
    @DisplayName("hides a retained user from repeated deletion without resetting retainedAt or auditing it again")
    void shouldReturnNotFoundForRepeatedRetainedUserDeletionWithoutResettingRetainedAt() {
        // Arrange
        UUID userId = this.create("repeated-delete-" + UUID.randomUUID(), Set.of(), Set.of());

        // Act
        this.api().users().delete(userId);
        var retained = this.users.require(userId);
        assertThat(retained.retainedAt()).isNotNull();

        assertThatThrownBy(() -> this.api().users().delete(userId)).isInstanceOfSatisfying(
            HttpClientErrorException.NotFound.class,
            exception -> assertFailure(exception, HttpStatus.NOT_FOUND, "DOMAIN_NOT_FOUND")
        );
        // Direct Statements of a User have no route.
        assertThatThrownBy(() ->
            this.api().patchJson("/api/v0/users/" + userId + "/statements", "{\"statementIds\":[]}")
        ).isInstanceOf(HttpClientErrorException.NotFound.class);

        // Assert
        var afterRepeatedDelete = this.users.require(userId);
        assertThat(afterRepeatedDelete.status()).isEqualTo(retained.status());
        assertThat(afterRepeatedDelete.retainedAt()).isEqualTo(retained.retainedAt());
        assertThat(
            this.jdbc.queryForList(
                "select operation from audit_logs where entity_id = ? order by occurred_at, id",
                String.class,
                userId.toString()
            )
        ).containsExactly("CREATE", "DELETE");
    }

    /**
     * Verifies that User details are readable through the public API only for authorized, existing Users.
     *
     * Given: a User with one direct Role and Group, where the Group has a child Group and its own Role, and the Role has a child Role, plus a random unknown id.
     * Expect: assigned and inherited entries are separate, each inherited one names where it comes from, and the unknown id returns HTTP 404.
     */
    @Tag("testcase:PEOPLE-TC-0059:-aUiC_oy")
    @Test
    @Tag("requirement:USER-UI-0003")
    @Tag("requirement:USER-AC-0010")
    @DisplayName("reads one user and hides unknown users")
    void shouldReadUserDetailsWhenUserIsVisible() {
        String roleName = uniqueRoleName("DetailRole");
        String groupName = uniqueGroupName("DetailGroup");
        UUID childRole = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("DetailChildRole"), null, Set.of()));
        UUID childGroup = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("DetailChildGroup"), null, Set.of(), Set.of()));
        UUID role = this.api()
            .roles()
            .create(new CreateRoleRequest(roleName, null, Set.of(childRole)));
        UUID groupRole = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("DetailGroupRole"), null, Set.of()));
        UUID group = this.api()
            .groups()
            .create(new CreateGroupRequest(groupName, null, Set.of(childGroup), Set.of(groupRole)));
        UUID id = this.create("detail-" + UUID.randomUUID().toString().replace("-", ""), List.of(role), List.of(group));

        String response = this.api().get("/api/v0/users/" + id);

        assertThat(response)
            .contains("\"code\":\"resource.user.read\"")
            .contains("\"id\":\"" + id + "\"")
            .contains("\"status\":\"ACTIVE\"")
            .contains("\"assigned\":[{\"id\":\"" + group + "\"")
            .contains("\"assigned\":[{\"id\":\"" + role + "\"")
            .contains("\"inherited\":[{\"id\":\"" + childGroup + "\"")
            .contains("\"via\":[{\"kind\":\"GROUP\",\"id\":\"" + group + "\"")
            .contains("\"id\":\"" + childRole + "\"")
            .contains("\"via\":[{\"kind\":\"ROLE\",\"id\":\"" + role + "\"")
            .contains("\"id\":\"" + groupRole + "\"");
        assertThat(this.api().getStatus("/api/v0/users/" + UUID.randomUUID())).isEqualTo(404);
    }

    /**
     * Verifies that an inherited Group reachable from two assigned Groups names both sources.
     *
     * Given: a child Group included by two Groups that are both assigned to a User.
     * Expect: the child Group appears once as inherited and lists both assigned Groups as its sources.
     */
    @Tag("testcase:PEOPLE-TC-0059:-aUiC_oy")
    @Test
    @Tag("requirement:USER-AC-0010")
    @DisplayName("lists every assigned source of an inherited group")
    void shouldListEverySourceOfInheritedGroup() {
        UUID child = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("SharedChild"), null, Set.of(), Set.of()));
        UUID first = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("FirstParent"), null, Set.of(child), Set.of()));
        UUID second = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("SecondParent"), null, Set.of(child), Set.of()));
        UUID id = this.create(
            "shared-" + UUID.randomUUID().toString().replace("-", ""),
            List.of(),
            List.of(first, second)
        );

        String response = this.api().get("/api/v0/users/" + id);

        assertThat(response)
            .contains("\"inherited\":[{\"id\":\"" + child + "\"")
            .contains("\"kind\":\"GROUP\",\"id\":\"" + first + "\"")
            .contains("\"kind\":\"GROUP\",\"id\":\"" + second + "\"");
    }

    /**
     * Verifies that effective Statements are returned as a flat list with display fields only.
     *
     * Given: a User holding a Statement that targets the User API operations.
     * Expect: the response lists its code once and exposes no effect, scope, target or policy.
     */
    @Tag("testcase:PEOPLE-TC-0060:BSHVfw6d")
    @Test
    @Tag("requirement:USER-UI-0004")
    @DisplayName("lists effective statements as a flat list without policy internals")
    void shouldListEffectiveStatementsAsFlatList() {
        String code = "effective-" + UUID.randomUUID();
        UUID statement = this.createStatement(code);
        UUID user = this.create("effective-" + UUID.randomUUID().toString().replace("-", ""), List.of(), List.of());
        AuditContexts.run(
            AuditContext.system(
                "integration-fixture",
                AuditExecutor.test("web-test"),
                AuditCause.test("assign-statements")
            ),
            () -> this.grants.setStatements(AccessScope.INSTANCE, IdentitySubjects.user(user), Set.of(statement))
        );

        String response = this.api().get("/api/v0/users/" + user + "/effective-statements");

        assertThat(response)
            .contains("\"code\":\"resource.user.effective-statements.listed\"")
            .contains("\"code\":\"" + code + "\"")
            .doesNotContain("\"effect\"")
            .doesNotContain("\"policy\"")
            .doesNotContain("\"target\"");
        assertThat(this.api().getStatus("/api/v0/users/" + UUID.randomUUID() + "/effective-statements")).isEqualTo(404);
    }

    /**
     * Verifies that one update replaces the profile and the direct Role and Group assignments together.
     *
     * Given: a User assigned one Role and one Group.
     * Expect: PATCH changes the names and emails and swaps both assignments, and the details show only the new ones.
     */
    @Tag("testcase:PEOPLE-TC-0010:eTvccbyc")
    @Test
    @Tag("requirement:USER-FR-0008")
    @Tag("requirement:USER-AC-0011")
    @DisplayName("updates profile and direct assignments together")
    void shouldUpdateProfileAndAssignmentsTogether() {
        UUID oldRole = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("OldRole"), null, Set.of()));
        UUID newRole = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("NewRole"), null, Set.of()));
        UUID oldGroup = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("OldGroup"), null, Set.of(), Set.of()));
        UUID newGroup = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupName("NewGroup"), null, Set.of(), Set.of()));
        String username = "update-" + UUID.randomUUID().toString().replace("-", "");
        UUID id = this.create(username, List.of(oldRole), List.of(oldGroup));

        this.api().patchJson(
            "/api/v0/users/" + id,
            "{\"firstName\":\" Grace \",\"lastName\":\"Hopper\",\"emails\":[\"Grace." +
                username +
                "@Example.com\"],\"roleIds\":[\"" +
                newRole +
                "\"],\"groupIds\":[\"" +
                this.groups.globalGroupId().orElseThrow() +
                "\",\"" +
                newGroup +
                "\"]}"
        );

        var updated = this.users.require(id);
        assertThat(updated.username()).isEqualTo(username);
        assertThat(updated.firstName()).isEqualTo("Grace");
        assertThat(updated.lastName()).isEqualTo("Hopper");
        assertThat(updated.displayName()).isEqualTo("Grace Hopper");
        assertThat(updated.emails()).containsExactly("grace." + username + "@example.com");
        assertThat(this.users.roleIds(id)).containsExactly(newRole);
        String details = this.api().get("/api/v0/users/" + id);
        assertThat(details)
            .contains(newGroup.toString())
            .contains("\"assigned\":[{\"id\":\"" + newRole + "\"")
            .doesNotContain(oldGroup.toString())
            .doesNotContain(oldRole.toString());
    }

    /**
     * Verifies that a rejected update leaves the whole User unchanged.
     *
     * Given: two Users and an update that changes names and a Role but reuses the other User's email.
     * Expect: HTTP 409 and neither the names nor the Role assignment changed.
     */
    @Tag("testcase:PEOPLE-TC-0011:jpjmM7wp")
    @Test
    @Tag("requirement:USER-FR-0008")
    @Tag("requirement:USER-AC-0011")
    @DisplayName("rolls back an update that reuses another user's email")
    void shouldRollBackUpdateWhenEmailBelongsToAnotherUser() {
        UUID role = this.api()
            .roles()
            .create(new CreateRoleRequest(uniqueRoleName("RolledBack"), null, Set.of()));
        String taken = "taken-" + UUID.randomUUID().toString().replace("-", "");
        this.create(taken, Set.of(), Set.of());
        UUID id = this.create("rollback-" + UUID.randomUUID().toString().replace("-", ""), Set.of(), Set.of());

        assertThatThrownBy(() ->
            this.api().patchJson(
                "/api/v0/users/" + id,
                "{\"lastName\":\"Changed\",\"emails\":[\"" + taken + "@example.com\"],\"roleIds\":[\"" + role + "\"]}"
            )
        ).isInstanceOf(HttpClientErrorException.Conflict.class);

        assertThat(this.users.require(id).lastName()).isEqualTo("User");
        assertThat(this.users.roleIds(id)).isEmpty();
    }

    /**
     * Verifies that retained and unknown Users are outside the authorized update target space.
     *
     * Given: a retained User and an unknown id.
     * Expect: PATCH returns HTTP 404 for both and the retained profile stays unchanged.
     */
    @Tag("testcase:PEOPLE-TC-0012:Q0FE3ed0")
    @Test
    @Tag("requirement:USER-FR-0008")
    @DisplayName("hides retained and unknown users from updates")
    void shouldReturnNotFoundWhenUpdatingRetainedOrUnknownUser() {
        UUID id = this.create("retained-update-" + UUID.randomUUID().toString().replace("-", ""), Set.of(), Set.of());
        this.api().users().delete(id);

        assertThatThrownBy(() ->
            this.api().patchJson("/api/v0/users/" + id, "{\"lastName\":\"Changed\"}")
        ).isInstanceOf(HttpClientErrorException.NotFound.class);
        assertThatThrownBy(() ->
            this.api().patchJson("/api/v0/users/" + UUID.randomUUID(), "{\"lastName\":\"Changed\"}")
        ).isInstanceOf(HttpClientErrorException.NotFound.class);
        assertThat(this.users.require(id).lastName()).isEqualTo("User");
    }

    private UUID create(String username, Collection<UUID> roleIds, Collection<UUID> groupIds) {
        return this.api()
            .users()
            .create(
                new CreateUserRequest(username, Set.of(username + "@example.com"), "Test", "User", roleIds, groupIds)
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
                    new StatementTarget(new StatementApiTarget("GET", "/api/v0/users")),
                    "return true;"
                )
            );
    }

    private static String uniqueRoleName(String prefix) {
        return prefix + UUID.randomUUID().toString().replace("-", "");
    }

    private static String uniqueGroupName(String prefix) {
        return prefix + UUID.randomUUID().toString().replace("-", "");
    }
}
