package io.taskmigo.web.api.v0.auth.user;

import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.user.application.api.UserService;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;

/// Separates what a User is assigned directly from what is only inherited, naming where each inherited entry comes from.
@Component
class UserAccessAssembler {

    private final UserService users;
    private final MembershipService memberships;
    private final GroupService groups;
    private final RoleService roles;

    UserAccessAssembler(UserService users, MembershipService memberships, GroupService groups, RoleService roles) {
        this.users = users;
        this.memberships = memberships;
        this.groups = groups;
        this.roles = roles;
    }

    Result assemble(UUID userId) {
        List<GroupInfo> assignedGroups = this.groups.groupsByIds(this.memberships.groupsForUser(userId));
        List<RoleInfo> assignedRoles = this.roles.rolesByIds(this.users.roleIds(userId));
        Set<UUID> assignedGroupIds = new HashSet<>();
        assignedGroups.forEach(group -> assignedGroupIds.add(group.id()));
        Set<UUID> assignedRoleIds = new HashSet<>();
        assignedRoles.forEach(role -> assignedRoleIds.add(role.id()));

        // Every inherited entry lists each directly assigned Group or Role that leads to it, so removing one source
        // only removes the entry when no other source remains.
        Map<UUID, Inheritance> inheritedGroups = new LinkedHashMap<>();
        Map<UUID, Inheritance> inheritedRoles = new LinkedHashMap<>();
        for (GroupInfo assigned : assignedGroups) {
            UserController.Via source = new UserController.Via("GROUP", assigned.id(), assigned.displayName());
            for (GroupInfo descendant : descendantGroups(assigned)) {
                if (!assignedGroupIds.contains(descendant.id())) {
                    inheritance(inheritedGroups, descendant.id(), descendant.code(), descendant.displayName()).add(
                        source
                    );
                }
            }
            for (GroupInfo reached : withDescendants(assigned)) {
                for (RoleInfo held : this.roles.rolesByIds(this.groups.roleIds(reached.id()))) {
                    for (RoleInfo role : withDescendants(held)) {
                        if (!assignedRoleIds.contains(role.id())) {
                            inheritance(inheritedRoles, role.id(), role.code(), role.displayName()).add(source);
                        }
                    }
                }
            }
        }
        for (RoleInfo assigned : assignedRoles) {
            UserController.Via source = new UserController.Via("ROLE", assigned.id(), assigned.displayName());
            for (RoleInfo descendant : descendantRoles(assigned)) {
                if (!assignedRoleIds.contains(descendant.id())) {
                    inheritance(inheritedRoles, descendant.id(), descendant.code(), descendant.displayName()).add(
                        source
                    );
                }
            }
        }

        return new Result(
            new UserController.Access(
                assignedGroups
                    .stream()
                    .map(g -> reference(g.id(), g.code(), g.displayName()))
                    .toList(),
                inherited(inheritedGroups)
            ),
            new UserController.Access(
                assignedRoles
                    .stream()
                    .map(r -> reference(r.id(), r.code(), r.displayName()))
                    .toList(),
                inherited(inheritedRoles)
            )
        );
    }

    record Result(UserController.Access groups, UserController.Access roles) {}

    private static List<GroupInfo> descendantGroups(GroupInfo group) {
        List<GroupInfo> all = new ArrayList<>();
        for (GroupInfo child : group.children()) {
            all.add(child);
            all.addAll(descendantGroups(child));
        }
        return all;
    }

    private static List<RoleInfo> descendantRoles(RoleInfo role) {
        List<RoleInfo> all = new ArrayList<>();
        for (RoleInfo child : role.children()) {
            all.add(child);
            all.addAll(descendantRoles(child));
        }
        return all;
    }

    private static UserController.Reference reference(UUID id, String code, String displayName) {
        return new UserController.Reference(id, code, displayName);
    }

    private static Inheritance inheritance(Map<UUID, Inheritance> entries, UUID id, String code, String displayName) {
        return entries.computeIfAbsent(id, key -> new Inheritance(id, code, displayName));
    }

    private static List<UserController.Inherited> inherited(Map<UUID, Inheritance> entries) {
        return entries
            .values()
            .stream()
            .map(entry -> new UserController.Inherited(entry.id, entry.code, entry.displayName, entry.sources))
            .toList();
    }

    private static List<GroupInfo> withDescendants(GroupInfo group) {
        List<GroupInfo> all = new ArrayList<>();
        all.add(group);
        all.addAll(descendantGroups(group));
        return all;
    }

    private static List<RoleInfo> withDescendants(RoleInfo role) {
        List<RoleInfo> all = new ArrayList<>();
        all.add(role);
        all.addAll(descendantRoles(role));
        return all;
    }

    /// One inherited entry and the distinct directly assigned sources that lead to it.
    private static final class Inheritance {

        private final UUID id;
        private final String code;
        private final String displayName;
        private final List<UserController.Via> sources = new ArrayList<>();

        private Inheritance(UUID id, String code, String displayName) {
            this.id = id;
            this.code = code;
            this.displayName = displayName;
        }

        private void add(UserController.Via source) {
            if (!this.sources.contains(source)) {
                this.sources.add(source);
            }
        }
    }
}
