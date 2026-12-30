package io.taskmigo.web.api.v0.auth.group;

import static io.taskmigo.web.api.v0.testing.ApiFailures.assertFailure;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.subject.application.api.SubjectRoleQueryService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateGroupRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.HttpClientErrorException;

@Tag("feature/audit")
@Tag("feature/people")
class GroupApiIntegrationTest extends ApiIntegrationTestSupport {

    private final RoleService access;
    private final GroupService groups;
    private final GroupProvisioningService provisioning;
    private final SubjectRoleQueryService effectiveRoles;
    private final JdbcTemplate jdbc;

    GroupApiIntegrationTest(
        RoleService access,
        GroupService groups,
        GroupProvisioningService provisioning,
        SubjectRoleQueryService effectiveRoles,
        JdbcTemplate jdbc
    ) {
        this.access = access;
        this.groups = groups;
        this.provisioning = provisioning;
        this.effectiveRoles = effectiveRoles;
        this.jdbc = jdbc;
    }

    @Tag("testcase:PEOPLE-TC-0043:UKmeJbSO")
    @Test
    @DisplayName("creates a group with unique child groups and roles")
    void shouldCreateGroupWithUniqueRelationshipsWhenChildrenAndRolesAreProvided() {
        String employeeCode = uniqueRoleName("EmployeeRole");
        UUID employee = this.access.createRole(AccessScope.INSTANCE, employeeCode, employeeCode, null, Set.of());
        String developerCode = uniqueRoleName("DeveloperRole");
        UUID developer = this.access.createRole(
            AccessScope.INSTANCE,
            developerCode,
            developerCode,
            null,
            Set.of(employee)
        );
        UUID backend = this.groups.create(
            AccessScope.INSTANCE,
            "Backend",
            "Backend",
            null,
            Set.of(),
            Set.of(developer)
        );

        UUID created = this.api()
            .groups()
            .create(
                new CreateGroupRequest("Engineering", null, List.of(backend, backend), List.of(employee, employee))
            );

        assertThat(this.effectiveRoles.effectiveRoles(IdentitySubjects.group(created)))
            .extracting(RoleInfo::id)
            .containsExactlyElementsOf(List.of(employee, developer).stream().sorted().toList());
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from group_hierarchy where parent_group_id = ? and child_group_id = ?",
                Integer.class,
                created,
                backend
            )
        ).isEqualTo(1);
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from subject_role_bindings where subject_type = ? and subject_id = ? and role_id = ?",
                Integer.class,
                "identity:group",
                created,
                employee
            )
        ).isEqualTo(1);
    }

    @Test
    @DisplayName("creates a group without relationships")
    void shouldCreateGroupWhenRelationshipsAreOmitted() {
        UUID created = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupCode("Leaf"), null, null, null));

        assertThat(this.effectiveRoles.effectiveRoles(IdentitySubjects.group(created))).isEmpty();
    }

    /**
     * Verifies that duplicate runtime Group codes are reported as a stable conflict instead of a persistence failure.
     *
     * Given: a Group with a child Group has already been created through the public API with a generated code.
     * Expect: creating another Group with the same code and no child returns HTTP 409 and a domain conflict message, and
     * the first Group keeps its child.
     */
    @Tag("testcase:PEOPLE-TC-0043:UKmeJbSO")
    @Test
    @Tag("requirement:GROUP-BR-0001")
    @DisplayName("rejects duplicate group codes with a conflict")
    void shouldReturnConflictWhenGroupCodeAlreadyExists() {
        // Arrange
        String code = uniqueGroupCode("Duplicate");
        UUID child = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupCode("Child"), null, null, null));
        this.api()
            .groups()
            .create(new CreateGroupRequest(code, null, List.of(child), null));
        var before = this.hierarchy();

        // Act + Assert
        assertThatThrownBy(() ->
            this.api()
                .groups()
                .create(new CreateGroupRequest(code, null, null, null))
        ).isInstanceOfSatisfying(HttpClientErrorException.Conflict.class, exception -> {
            assertFailure(exception, HttpStatus.CONFLICT, "DOMAIN_CONFLICT");
            assertThat(exception.getResponseBodyAsString()).contains("Group code already exists");
        });
        assertThat(this.hierarchy()).isEqualTo(before);
    }

    @Test
    @DisplayName("lists groups with their children using offset pagination")
    void shouldListGroupsWithChildrenWhenOffsetPaginationIsRequested() {
        String leafCode = uniqueGroupCode("Leaf");
        String rootCode = uniqueGroupCode("Root");
        UUID leaf = this.groups.create(
            AccessScope.INSTANCE,
            leafCode,
            "A descendant",
            "A descendant",
            Set.of(),
            Set.of()
        );
        UUID root = this.groups.create(AccessScope.INSTANCE, rootCode, "Root", "A parent", Set.of(leaf), Set.of());

        String response = this.api().get("/api/v0/groups?page=1&pageSize=100");

        assertThat(response)
            .contains("\"id\":\"" + root + "\"")
            .contains("\"code\":\"" + rootCode + "\"")
            .contains("\"displayName\":\"Root\"")
            .contains("\"description\":\"A parent\"")
            .contains("\"children\":[{\"id\":\"" + leaf + "\"")
            .contains("\"type\":\"offset\"")
            .contains("\"currentPage\":1")
            .contains("\"pageSize\":100")
            .contains("\"totalItems\":");
    }

    @Tag("testcase:PEOPLE-TC-0043:UKmeJbSO")
    @Test
    @Tag("requirement:GROUP-BR-0001")
    @DisplayName("rejects unknown group and role relationships without persisting the group")
    void shouldRollBackGroupCreationWhenRelationshipsAreUnknown() {
        UUID known = this.api()
            .groups()
            .create(new CreateGroupRequest(uniqueGroupCode("Known"), null, null, null));
        var before = this.hierarchy();

        assertThatThrownBy(() ->
            this.api()
                .groups()
                .create(new CreateGroupRequest("Invalid", null, List.of(known, UUID.randomUUID()), null))
        ).isInstanceOfSatisfying(HttpClientErrorException.BadRequest.class, exception -> {
            assertFailure(exception, HttpStatus.BAD_REQUEST, "DOMAIN_BAD_REQUEST");
            assertThat(exception.getResponseBodyAsString()).contains("One or more child Groups do not exist");
        });

        assertThatThrownBy(() ->
            this.api()
                .groups()
                .create(new CreateGroupRequest("Invalid", null, List.of(known), List.of(UUID.randomUUID())))
        ).isInstanceOfSatisfying(HttpClientErrorException.BadRequest.class, exception -> {
            assertFailure(exception, HttpStatus.BAD_REQUEST, "DOMAIN_BAD_REQUEST");
            assertThat(exception.getResponseBodyAsString()).contains("One or more Roles do not exist");
        });

        assertThat(this.hierarchy()).isEqualTo(before);
    }

    /// Returns every Group with the codes of its children.
    private List<Map<String, @Nullable Object>> hierarchy() {
        return this.jdbc.queryForList(
            """
            select parent.code, child.code as child_code
            from groups parent
            left join group_hierarchy link on link.parent_group_id = parent.id
            left join groups child on child.id = link.child_group_id
            order by parent.code, child.code
            """
        );
    }

    /**
     * Verifies that an update replaces the requested parts of a Group and that the details show the result.
     *
     * Given: a Group with one child and one Role, and an update with a new name, no description and other links.
     * Expect: the details keep the code, show the new values and links only, and one UPDATE is audited.
     */
    @Tag("testcase:AUDIT-TC-0006:ZY8yOM0b")
    @Tag("testcase:PEOPLE-TC-0044:uLj9Aakc")
    @Test
    @Tag("requirement:GROUP-AC-0001")
    @DisplayName("updates a group and shows its direct and inherited access")
    void shouldReplaceProfileAndLinksWhenGroupIsUpdated() {
        // Arrange
        UUID oldRole = this.role("OldRole", Set.of());
        UUID inheritedRole = this.role("Inherited", Set.of());
        UUID newRole = this.role("NewRole", Set.of(inheritedRole));
        UUID oldChild = this.group("OldChild", Set.of(), Set.of());
        UUID grandchild = this.group("Grandchild", Set.of(), Set.of());
        UUID newChild = this.group("NewChild", Set.of(grandchild), Set.of());
        String code = uniqueGroupCode("Updated");
        UUID id = this.groups.create(
            AccessScope.INSTANCE,
            code,
            "Before",
            "Old text",
            Set.of(oldChild),
            Set.of(oldRole)
        );

        // Act
        this.api().patchJson(
            "/api/v0/groups/" + id,
            """
            {"displayName":" After ","description":"","groupIds":["%s"],"roleIds":["%s"]}
            """.formatted(newChild, newRole)
        );

        // Assert
        String details = this.api().get("/api/v0/groups/" + id);
        assertThat(details)
            .contains("\"code\":\"" + code + "\"")
            .contains("\"displayName\":\"After\"")
            .contains("\"managed\":false")
            .contains("\"assigned\":[{\"id\":\"" + newChild + "\"")
            .contains("\"inherited\":[{\"id\":\"" + grandchild + "\"")
            .contains("\"assigned\":[{\"id\":\"" + newRole + "\"")
            .contains("\"inherited\":[{\"id\":\"" + inheritedRole + "\"")
            .doesNotContain("Old text", oldChild.toString(), oldRole.toString());
        assertThat(this.auditedOperations(id)).containsExactly("UPDATE");
    }

    /**
     * Verifies that a rejected update leaves the whole Group unchanged.
     *
     * Given: a Group and its parent, and an update that renames the Group and makes the parent its child.
     * Expect: HTTP 400, and neither the name nor the hierarchy changed.
     */
    @Tag("testcase:PEOPLE-TC-0044:uLj9Aakc")
    @Test
    @Tag("requirement:GROUP-AC-0001")
    @DisplayName("rolls back an update that would create a cycle")
    void shouldRollBackUpdateWhenHierarchyWouldContainCycle() {
        // Arrange
        UUID id = this.group("Child", Set.of(), Set.of());
        UUID parent = this.group("Parent", Set.of(id), Set.of());

        // Act + Assert
        assertThatThrownBy(() ->
            this.api().patchJson(
                "/api/v0/groups/" + id,
                "{\"displayName\":\"Changed\",\"groupIds\":[\"" + parent + "\"]}"
            )
        ).isInstanceOf(HttpClientErrorException.BadRequest.class);
        assertThat(this.api().get("/api/v0/groups/" + id)).doesNotContain("Changed", parent.toString());
        assertThat(this.auditedOperations(id)).isEmpty();
    }

    /**
     * Verifies that deleting a Group removes only the Group and its links.
     *
     * Given: a Group with a parent, a child, a Role and one member.
     * Expect: the Group reads as HTTP 404, its links are gone, and the parent, child, Role and member remain.
     */
    @Tag("testcase:AUDIT-TC-0006:ZY8yOM0b")
    @Tag("testcase:PEOPLE-TC-0046:12FXu-M_")
    @Test
    @Tag("requirement:GROUP-AC-0002")
    @DisplayName("deletes a group with its links and keeps what it linked")
    void shouldRemoveOnlyGroupAndLinksWhenGroupIsDeleted() {
        // Arrange
        UUID role = this.role("KeptRole", Set.of());
        UUID child = this.group("KeptChild", Set.of(), Set.of());
        UUID id = this.group("Deleted", Set.of(child), Set.of(role));
        UUID parent = this.group("KeptParent", Set.of(id), Set.of());
        String username = "member-" + UUID.randomUUID().toString().replace("-", "");
        UUID member = this.api()
            .users()
            .create(new CreateUserRequest(username, Set.of(), "Test", "User", Set.of(), Set.of(id)));

        // Act
        this.api().groups().delete(id);

        // Assert
        assertThat(this.api().getStatus("/api/v0/groups/" + id)).isEqualTo(404);
        assertThatThrownBy(() -> this.api().groups().delete(id)).isInstanceOf(HttpClientErrorException.NotFound.class);
        assertThat(this.api().getStatus("/api/v0/groups/" + child)).isEqualTo(200);
        assertThat(this.api().getStatus("/api/v0/roles/" + role)).isEqualTo(200);
        assertThat(this.api().get("/api/v0/groups/" + parent)).doesNotContain(id.toString());
        assertThat(this.api().get("/api/v0/users/" + member)).doesNotContain(id.toString(), role.toString());
        assertThat(this.auditedOperations(id)).containsExactly("DELETE");
    }

    /**
     * Verifies that an installed Group is read-only over HTTP.
     *
     * Given: a Group that provisioning installed.
     * Expect: its details say that it is managed, PATCH and DELETE return HTTP 409, and it still exists unchanged.
     */
    @Tag("testcase:PEOPLE-TC-0046:12FXu-M_")
    @Test
    @Tag("requirement:GROUP-AC-0002")
    @DisplayName("refuses to change or delete an installed group")
    void shouldReturnConflictWhenInstalledGroupIsChangedOrDeleted() {
        // Arrange
        UUID id = AuditContexts.call(
            AuditContext.system("group-fixture", AuditExecutor.test("web-test"), AuditCause.test("installed-group")),
            () -> this.provisioning.reconcileGroup(uniqueGroupCode("Installed"), "Installed", null, List.of()).id()
        );
        assertThat(this.api().get("/api/v0/groups/" + id)).contains("\"managed\":true");

        // Act + Assert
        assertThatThrownBy(() ->
            this.api().patchJson("/api/v0/groups/" + id, "{\"displayName\":\"Changed\"}")
        ).isInstanceOf(HttpClientErrorException.Conflict.class);
        assertThatThrownBy(() -> this.api().groups().delete(id)).isInstanceOf(HttpClientErrorException.Conflict.class);
        assertThat(this.api().get("/api/v0/groups/" + id)).doesNotContain("Changed");
    }

    private UUID role(String prefix, Set<UUID> childIds) {
        String code = uniqueRoleName(prefix);
        return this.access.createRole(AccessScope.INSTANCE, code, code, null, childIds);
    }

    private UUID group(String prefix, Set<UUID> childIds, Set<UUID> roleIds) {
        String code = uniqueGroupCode(prefix);
        return this.groups.create(AccessScope.INSTANCE, code, code, null, childIds, roleIds);
    }

    private List<@Nullable String> auditedOperations(UUID id) {
        return this.jdbc.queryForList(
            "select operation from audit_logs where entity_type = 'group' and entity_id = ? order by occurred_at",
            String.class,
            id.toString()
        );
    }

    private static String uniqueRoleName(String prefix) {
        return prefix + UUID.randomUUID().toString().replace("-", "");
    }

    private static String uniqueGroupCode(String prefix) {
        return prefix + UUID.randomUUID().toString().replace("-", "");
    }
}
