package io.taskmigo.authorization.delegation;

import io.taskmigo.authorization.statement.StatementInfo;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/// Everything that a Role, Group or User has at one moment.
///
/// @param roles the codes of the Roles it has, directly or not, by identity; a Role does not count itself
/// @param statements the Statements it has, directly or not, by identity
/// @param complete whether nothing else can contribute; that is so for a User, and for a Role or Group that nobody has,
///     while the holders of a Role and the members of a Group may have more than it gives them
/// @param roleConditions for a Role or Group, the Statements that others may have and whose condition may ask for its
///     Roles; empty for a User
/// @param earlierNames the patterns of renamed parts of the user interface, each with its earlier names
public record AccessState(
    Map<UUID, String> roles,
    Map<UUID, StatementInfo> statements,
    boolean complete,
    List<StatementInfo> roleConditions,
    Map<String, List<String>> earlierNames
) {
    /// What something has that does not exist, or that nobody has yet.
    public static final AccessState NOTHING = new AccessState(Map.of(), Map.of(), false);

    public AccessState {
        roles = Map.copyOf(roles);
        statements = Map.copyOf(statements);
        roleConditions = List.copyOf(roleConditions);
        earlierNames = Map.copyOf(earlierNames);
    }

    /// Describes something that no renamed part matters to.
    public AccessState(
        Map<UUID, String> roles,
        Map<UUID, StatementInfo> statements,
        boolean complete,
        List<StatementInfo> roleConditions
    ) {
        this(roles, statements, complete, roleConditions, Map.of());
    }

    /// Describes something whose Roles no condition of others asks for.
    public AccessState(Map<UUID, String> roles, Map<UUID, StatementInfo> statements, boolean complete) {
        this(roles, statements, complete, List.of());
    }

    /// Returns what gives one Statement alone.
    public static AccessState of(StatementInfo statement) {
        return new AccessState(Map.of(), Map.of(statement.id(), statement), false);
    }

    /// Adds the Role itself, for a change that deletes it: its holders then lose the Role too.
    public AccessState including(UUID roleId, String code) {
        Map<UUID, String> all = new HashMap<>(this.roles);
        all.put(roleId, code);
        return new AccessState(all, this.statements, this.complete, this.roleConditions, this.earlierNames);
    }

    /// Says which parts of the user interface were renamed, so that a Deny of an earlier name still counts.
    public AccessState withEarlierNames(Map<String, List<String>> names) {
        return new AccessState(this.roles, this.statements, this.complete, this.roleConditions, names);
    }
}
