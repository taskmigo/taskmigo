package io.taskmigo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.role.RoleException;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.subject.application.api.SubjectRoleQueryService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.group.GroupException;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.testing.postgres.ResettablePostgresTest;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestConstructor;

@ResettablePostgresTest
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
        "taskmigo.oauth.signing-key-file=build/test-data/oauth-signing-key.pem",
        "taskmigo.oauth.signing-key-auto-create=true",
    }
)
@Import({ WebDatabaseTestConfiguration.class, RabbitTestConfiguration.class })
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@Tag("feature/people")
class GroupHierarchyIntegrationTest {

    private final GroupService groups;
    private final RoleService access;
    private final SubjectRoleQueryService effectiveRoles;
    private final JdbcTemplate jdbc;

    GroupHierarchyIntegrationTest(
        GroupService groups,
        RoleService access,
        SubjectRoleQueryService effectiveRoles,
        JdbcTemplate jdbc
    ) {
        this.groups = groups;
        this.access = access;
        this.effectiveRoles = effectiveRoles;
        this.jdbc = jdbc;
    }

    @Test
    @DisplayName("persists unique group edges and resolves descendant roles")
    void shouldResolveDescendantRolesWhenUniqueGroupEdgesArePersisted() {
        UUID employee = role("EmployeeRole");
        UUID developer = role("DeveloperRole");
        UUID manager = role("ManagerRole");
        this.access.setChildRoles(AccessScope.INSTANCE, developer, Set.of(employee));

        UUID engineering = group("Engineering");
        UUID backend = group("Backend");
        UUID platform = group("Platform");
        UUID frontend = group("Frontend");
        this.groups.setChildGroups(AccessScope.INSTANCE, engineering, List.of(frontend, backend, backend));
        this.groups.setChildGroups(AccessScope.INSTANCE, backend, Set.of(platform));
        this.groups.setRoles(AccessScope.INSTANCE, engineering, Set.of(manager));
        this.groups.setRoles(AccessScope.INSTANCE, platform, List.of(developer, developer));
        this.groups.setRoles(AccessScope.INSTANCE, frontend, Set.of(employee));

        assertThat(this.effectiveRoles.effectiveRoles(IdentitySubjects.group(engineering)))
            .extracting(RoleInfo::id)
            .containsExactlyElementsOf(List.of(employee, developer, manager).stream().sorted().toList());
        assertThat(this.effectiveRoles.effectiveRoles(IdentitySubjects.group(backend)))
            .extracting(RoleInfo::id)
            .containsExactlyElementsOf(List.of(employee, developer).stream().sorted().toList());
        assertThat(this.effectiveRoles.effectiveRoles(IdentitySubjects.group(frontend)))
            .extracting(RoleInfo::id)
            .containsExactly(employee);
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from group_hierarchy where parent_group_id = ? and child_group_id = ?",
                Integer.class,
                engineering,
                backend
            )
        ).isEqualTo(1);
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from group_hierarchy_closure where ancestor_group_id = ? and descendant_group_id = ?",
                Integer.class,
                engineering,
                engineering
            )
        ).isEqualTo(1);
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from group_hierarchy_closure where ancestor_group_id = ? and descendant_group_id = ?",
                Integer.class,
                engineering,
                platform
            )
        ).isEqualTo(1);
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from subject_role_bindings where subject_type = ? and subject_id = ? and role_id = ?",
                Integer.class,
                "identity:group",
                platform,
                developer
            )
        ).isEqualTo(1);
    }

    @Test
    @DisplayName("rejects group cycles without changing existing edges")
    void shouldPreserveExistingEdgesWhenGroupCycleIsRejected() {
        UUID root = group("RootGroup");
        UUID child = group("ChildGroup");
        UUID leaf = group("LeafGroup");
        UUID role = role("LeafRole");
        this.groups.setChildGroups(AccessScope.INSTANCE, root, Set.of(child));
        this.groups.setChildGroups(AccessScope.INSTANCE, child, Set.of(leaf));
        this.groups.setRoles(AccessScope.INSTANCE, leaf, Set.of(role));

        assertThatThrownBy(() -> this.groups.setChildGroups(AccessScope.INSTANCE, root, Set.of(root)))
            .isInstanceOf(GroupException.class)
            .hasMessageContaining("Group hierarchy must be acyclic");
        assertThatThrownBy(() -> this.groups.setChildGroups(AccessScope.INSTANCE, leaf, Set.of(root)))
            .isInstanceOf(GroupException.class)
            .hasMessageContaining("Group hierarchy must be acyclic");

        assertThat(this.effectiveRoles.effectiveRoles(IdentitySubjects.group(root)))
            .extracting(RoleInfo::id)
            .containsExactly(role);
        assertThat(this.effectiveRoles.effectiveRoles(IdentitySubjects.group(leaf)))
            .extracting(RoleInfo::id)
            .containsExactly(role);
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from group_hierarchy_closure where ancestor_group_id = ? and descendant_group_id = ?",
                Integer.class,
                root,
                leaf
            )
        ).isEqualTo(1);
    }

    @Test
    @DisplayName("rejects unknown group relationships without changing existing edges")
    void shouldPreserveExistingEdgesWhenGroupRelationshipIsUnknown() {
        UUID root = group("RootGroup");
        UUID child = group("ChildGroup");
        UUID role = role("RoleName");
        this.groups.setChildGroups(AccessScope.INSTANCE, root, Set.of(child));
        this.groups.setRoles(AccessScope.INSTANCE, child, Set.of(role));

        assertThatThrownBy(() -> this.groups.setChildGroups(AccessScope.INSTANCE, root, Set.of(UUID.randomUUID())))
            .isInstanceOf(GroupException.class)
            .hasMessage("One or more child Groups do not exist");
        assertThatThrownBy(() -> this.groups.setRoles(AccessScope.INSTANCE, child, Set.of(UUID.randomUUID())))
            .isInstanceOf(RoleException.class)
            .hasMessage("One or more Roles do not exist");

        assertThat(this.effectiveRoles.effectiveRoles(IdentitySubjects.group(root)))
            .extracting(RoleInfo::id)
            .containsExactly(role);
    }

    private UUID group(String name) {
        String code = name + UUID.randomUUID().toString().replace("-", "");
        return this.groups.create(AccessScope.INSTANCE, code, code, null, Set.of(), Set.of());
    }

    private UUID role(String name) {
        String code = name + UUID.randomUUID().toString().replace("-", "");
        return this.access.createRole(AccessScope.INSTANCE, code, code, null, Set.of());
    }
}
