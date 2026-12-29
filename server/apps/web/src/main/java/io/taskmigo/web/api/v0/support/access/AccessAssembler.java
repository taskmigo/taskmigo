package io.taskmigo.web.api.v0.support.access;

import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.application.api.GroupService;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/// Separates what a User, Group or Role is assigned directly from what is only inherited, naming where each inherited
/// entry comes from.
@Component
public class AccessAssembler {

    private final GroupService groups;
    private final RoleService roles;
    private final StatementService statements;

    AccessAssembler(GroupService groups, RoleService roles, StatementService statements) {
        this.groups = groups;
        this.roles = roles;
        this.statements = statements;
    }

    /// Resolves the Groups and Roles of a User, marking the assignment that the User can never lose.
    public Result assembleForUser(Collection<UUID> groupIds, Collection<UUID> roleIds) {
        return this.assemble(groupIds, roleIds, true);
    }

    /// Resolves the Groups and Roles reached from the directly assigned ones.
    public Result assemble(Collection<UUID> groupIds, Collection<UUID> roleIds) {
        return this.assemble(groupIds, roleIds, false);
    }

    private Result assemble(Collection<UUID> groupIds, Collection<UUID> roleIds, boolean ofUser) {
        List<GroupInfo> assignedGroups = this.groups.groupsByIds(groupIds);
        List<RoleInfo> assignedRoles = this.roles.rolesByIds(roleIds);
        Set<UUID> assignedGroupIds = new HashSet<>();
        assignedGroups.forEach(group -> assignedGroupIds.add(group.id()));
        Set<UUID> assignedRoleIds = new HashSet<>();
        assignedRoles.forEach(role -> assignedRoleIds.add(role.id()));

        // Every inherited entry lists each directly assigned Group or Role that leads to it, so removing one source
        // only removes the entry when no other source remains.
        Map<UUID, Inheritance> inheritedGroups = new LinkedHashMap<>();
        Map<UUID, Inheritance> inheritedRoles = new LinkedHashMap<>();
        for (GroupInfo assigned : assignedGroups) {
            AccessSet.Via source = new AccessSet.Via("GROUP", assigned.id(), assigned.displayName());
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
            AccessSet.Via source = new AccessSet.Via("ROLE", assigned.id(), assigned.displayName());
            for (RoleInfo descendant : descendantRoles(assigned)) {
                if (!assignedRoleIds.contains(descendant.id())) {
                    inheritance(inheritedRoles, descendant.id(), descendant.code(), descendant.displayName()).add(
                        source
                    );
                }
            }
        }

        return new Result(
            new AccessSet(
                assignedGroups
                    .stream()
                    .map(g -> reference(g.id(), g.code(), g.displayName(), ofUser && g.mandatory()))
                    .toList(),
                inherited(inheritedGroups)
            ),
            new AccessSet(
                assignedRoles
                    .stream()
                    .map(r -> reference(r.id(), r.code(), r.displayName(), false))
                    .toList(),
                inherited(inheritedRoles)
            )
        );
    }

    /// Names the Groups by identity.
    public Map<UUID, AccessSet.Reference> groups(Collection<UUID> ids) {
        return this.groups
            .groupsByIds(ids)
            .stream()
            .collect(Collectors.toMap(GroupInfo::id, g -> reference(g.id(), g.code(), g.displayName(), g.mandatory())));
    }

    /// Names the Roles by identity.
    public Map<UUID, AccessSet.Reference> roles(Collection<UUID> ids) {
        return this.roles
            .rolesByIds(ids)
            .stream()
            .collect(Collectors.toMap(RoleInfo::id, r -> reference(r.id(), r.code(), r.displayName(), false)));
    }

    /// Resolves the Statements of a Role, keeping its own apart from those it only has through its child Roles.
    public StatementSet statements(RoleInfo role) {
        Set<UUID> reachable = new HashSet<>();
        withDescendants(role).forEach(item -> reachable.add(item.id()));
        Map<UUID, Set<UUID>> statementIds = this.roles.statementIds(reachable);
        Set<UUID> assignedIds = statementIds.getOrDefault(role.id(), Set.of());
        Map<UUID, List<AccessSet.Via>> sources = new HashMap<>();
        for (RoleInfo child : role.children()) {
            Set<UUID> reached = new HashSet<>();
            withDescendants(child).forEach(item -> reached.addAll(statementIds.getOrDefault(item.id(), Set.of())));
            for (UUID statementId : reached) {
                sources
                    .computeIfAbsent(statementId, key -> new ArrayList<>())
                    .add(new AccessSet.Via("ROLE", child.id(), child.displayName()));
            }
        }

        Set<UUID> all = new HashSet<>(assignedIds);
        all.addAll(sources.keySet());
        List<StatementSet.Reference> assigned = new ArrayList<>();
        List<StatementSet.Inherited> inherited = new ArrayList<>();
        for (StatementInfo statement : this.statements.statementsByIds(all)) {
            if (assignedIds.contains(statement.id())) {
                assigned.add(StatementSet.Reference.from(statement));
            } else {
                inherited.add(StatementSet.Inherited.from(statement, sources.getOrDefault(statement.id(), List.of())));
            }
        }
        return new StatementSet(assigned, inherited);
    }

    public record Result(AccessSet groups, AccessSet roles) {}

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

    private static AccessSet.Reference reference(UUID id, String code, String displayName, boolean mandatory) {
        return new AccessSet.Reference(id, code, displayName, mandatory);
    }

    private static Inheritance inheritance(Map<UUID, Inheritance> entries, UUID id, String code, String displayName) {
        return entries.computeIfAbsent(id, key -> new Inheritance(id, code, displayName));
    }

    private static List<AccessSet.Inherited> inherited(Map<UUID, Inheritance> entries) {
        return entries
            .values()
            .stream()
            .map(entry -> new AccessSet.Inherited(entry.id, entry.code, entry.displayName, entry.sources))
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
        private final List<AccessSet.Via> sources = new ArrayList<>();

        private Inheritance(UUID id, String code, String displayName) {
            this.id = id;
            this.code = code;
            this.displayName = displayName;
        }

        private void add(AccessSet.Via source) {
            if (!this.sources.contains(source)) {
                this.sources.add(source);
            }
        }
    }
}
