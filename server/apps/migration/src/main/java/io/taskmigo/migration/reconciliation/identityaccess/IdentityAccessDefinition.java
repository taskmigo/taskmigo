package io.taskmigo.migration.reconciliation.identityaccess;

import java.util.List;
import org.jspecify.annotations.Nullable;

/// Declares the desired system-managed Identity and Access Control resources.
public record IdentityAccessDefinition(
    List<User> users,
    List<Role> roles,
    List<Statement> statements,
    List<Group> groups
) {
    public IdentityAccessDefinition {
        users = List.copyOf(users);
        roles = List.copyOf(roles);
        statements = List.copyOf(statements);
        groups = List.copyOf(groups);
    }

    /// Defines one managed Identity User.
    public record User(
        String username,
        @Nullable String password,
        List<String> emails,
        String firstName,
        String lastName,
        List<String> roles,
        List<String> groups,
        Boolean absent
    ) {
        public User {
            absent = defaultAbsent(absent);
            emails = values(emails);
            roles = values(roles);
            groups = values(groups);
        }
    }

    /// Defines one managed Access Control Role.
    public record Role(
        String code,
        String displayName,
        @Nullable String description,
        List<String> statements,
        Boolean absent
    ) {
        public Role {
            absent = defaultAbsent(absent);
            statements = values(statements);
        }
    }

    /// Defines one managed Access Control Statement of the Instance.
    ///
    /// @param appliesTo organizations, projects or everywhere, or null for the Instance alone
    public record Statement(
        String code,
        @Nullable String description,
        String effect,
        String scope,
        Target target,
        String policy,
        @Nullable String appliesTo,
        Boolean absent
    ) {
        public Statement {
            absent = defaultAbsent(absent);
        }
    }

    /// Defines one managed Statement target: `api`, or `ui` for a Statement of UI scope.
    public record Target(@Nullable Api api, @Nullable Ui ui) {}

    /// Defines one managed UI target.
    public record Ui(String resource) {}

    /// Defines one managed API target.
    public record Api(String method, String path) {}

    /// Defines one managed Identity Group.
    public record Group(
        String code,
        String displayName,
        @Nullable String description,
        List<String> roles,
        Boolean absent
    ) {
        public Group {
            absent = defaultAbsent(absent);
            roles = values(roles);
        }
    }

    private static boolean defaultAbsent(@Nullable Boolean absent) {
        return Boolean.TRUE.equals(absent);
    }

    private static <T> List<T> values(@Nullable List<T> values) {
        return values == null ? List.of() : List.copyOf(values);
    }
}
