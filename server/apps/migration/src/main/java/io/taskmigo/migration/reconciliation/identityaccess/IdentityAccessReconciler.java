package io.taskmigo.migration.reconciliation.identityaccess;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.provisioning.AuthorizationProvisioningException;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import io.taskmigo.identity.provisioning.application.api.IdentityProvisioningService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/// Reconciles declarative Identity and Access Control resources through their provider-owned provisioning APIs.
@Component
public final class IdentityAccessReconciler {

    private final AuthorizationProvisioningService authorization;
    private final IdentityProvisioningService identity;
    private final GroupProvisioningService groups;
    private final PasswordEncoder passwords;

    IdentityAccessReconciler(
        AuthorizationProvisioningService authorization,
        IdentityProvisioningService identity,
        GroupProvisioningService groups,
        PasswordEncoder passwords
    ) {
        this.authorization = authorization;
        this.identity = identity;
        this.groups = groups;
        this.passwords = passwords;
    }

    public void validate(IdentityAccessDefinition data) {
        Map<String, IdentityAccessDefinition.Statement> statements = unique(
            data.statements(),
            IdentityAccessDefinition.Statement::code,
            "Statement"
        );
        Map<String, IdentityAccessDefinition.Role> roles = unique(
            data.roles(),
            IdentityAccessDefinition.Role::code,
            "Role"
        );
        Map<String, IdentityAccessDefinition.Group> groups = unique(
            data.groups(),
            IdentityAccessDefinition.Group::code,
            "Group"
        );
        unique(data.users(), IdentityAccessDefinition.User::username, "User");

        for (IdentityAccessDefinition.Role role : data.roles()) {
            if (role.absent()) {
                continue;
            }
            requireActiveReferences(
                role.statements(),
                statements,
                IdentityAccessDefinition.Statement::absent,
                "statement"
            );
        }
        for (IdentityAccessDefinition.Group group : data.groups()) {
            if (group.absent()) {
                continue;
            }
            requireActiveReferences(group.roles(), roles, IdentityAccessDefinition.Role::absent, "role");
        }
        for (IdentityAccessDefinition.User user : data.users()) {
            if (user.absent()) {
                continue;
            }
            requireActiveReferences(user.roles(), roles, IdentityAccessDefinition.Role::absent, "role");
            requireActiveReferences(user.groups(), groups, IdentityAccessDefinition.Group::absent, "group");
        }
    }

    public void reconcile(IdentityAccessDefinition data) {
        this.deleteAbsent(data);

        Map<String, UUID> statementIds = this.reconcileStatements(data.statements());
        Map<String, UUID> roleIds = this.reconcileRoles(data.roles(), statementIds);
        Map<String, UUID> groupIds = this.reconcileGroups(data.groups(), roleIds);
        this.reconcileUsers(data.users(), roleIds, groupIds);
    }

    private void deleteAbsent(IdentityAccessDefinition data) {
        data.users()
            .stream()
            .filter(IdentityAccessDefinition.User::absent)
            .forEach(user -> this.identity.deleteUser(user.username()));
        data.groups()
            .stream()
            .filter(IdentityAccessDefinition.Group::absent)
            .forEach(group -> this.groups.deleteGroup(group.code()));
        data.roles()
            .stream()
            .filter(IdentityAccessDefinition.Role::absent)
            .forEach(role -> this.authorization.deleteRole(AccessScope.INSTANCE, role.code()));
        data.statements()
            .stream()
            .filter(IdentityAccessDefinition.Statement::absent)
            .forEach(statement -> this.authorization.deleteStatement(AccessScope.INSTANCE, statement.code()));
    }

    private Map<String, UUID> reconcileStatements(List<IdentityAccessDefinition.Statement> definitions) {
        Map<String, UUID> result = new LinkedHashMap<>();
        for (IdentityAccessDefinition.Statement definition : definitions) {
            if (definition.absent()) {
                continue;
            }
            IdentityAccessDefinition.Api api = definition.target().api();
            IdentityAccessDefinition.Ui ui = definition.target().ui();
            UUID id = this.authorization
                .reconcileStatement(
                    AccessScope.INSTANCE,
                    new StatementDefinition(
                        definition.code(),
                        definition.description(),
                        Effect.from(definition.effect()),
                        Scope.from(definition.scope()),
                        api == null ? null : api.method(),
                        api == null ? null : api.path(),
                        definition.policy(),
                        applicability(definition.appliesTo()),
                        ui == null ? null : ui.resource()
                    )
                )
                .id();
            result.put(definition.code(), id);
        }
        return result;
    }

    private Map<String, UUID> reconcileRoles(
        List<IdentityAccessDefinition.Role> definitions,
        Map<String, UUID> statementIds
    ) {
        Map<String, UUID> result = new LinkedHashMap<>();
        for (IdentityAccessDefinition.Role definition : definitions) {
            if (definition.absent()) {
                continue;
            }
            Set<UUID> ids = definition.statements().stream().map(statementIds::get).collect(Collectors.toSet());
            UUID id = this.authorization
                .reconcileRole(
                    AccessScope.INSTANCE,
                    definition.code(),
                    definition.displayName(),
                    definition.description(),
                    ids
                )
                .id();
            result.put(definition.code(), id);
        }
        return result;
    }

    private Map<String, UUID> reconcileGroups(
        List<IdentityAccessDefinition.Group> definitions,
        Map<String, UUID> roleIds
    ) {
        Map<String, UUID> result = new LinkedHashMap<>();
        for (IdentityAccessDefinition.Group definition : definitions) {
            if (definition.absent()) {
                continue;
            }
            Set<UUID> ids = definition.roles().stream().map(roleIds::get).collect(Collectors.toSet());
            UUID id = this.groups
                .reconcileGroup(definition.code(), definition.displayName(), definition.description(), ids)
                .id();
            result.put(definition.code(), id);
        }
        return result;
    }

    private void reconcileUsers(
        List<IdentityAccessDefinition.User> definitions,
        Map<String, UUID> roleIds,
        Map<String, UUID> groupIds
    ) {
        for (IdentityAccessDefinition.User user : definitions) {
            if (user.absent()) {
                continue;
            }
            Set<UUID> roles = user.roles().stream().map(roleIds::get).collect(Collectors.toSet());
            Set<UUID> groups = user.groups().stream().map(groupIds::get).collect(Collectors.toSet());
            this.identity.reconcileUser(
                user.username(),
                this.initialPasswordHash(user.password()),
                user.emails(),
                user.firstName(),
                user.lastName(),
                roles,
                groups
            );
        }
    }

    private static Applicability applicability(@Nullable String appliesTo) {
        return switch (appliesTo) {
            case null -> Applicability.exact(AccessScope.INSTANCE);
            case "organizations" -> Applicability.everyOf(AccessScope.Type.ORGANIZATION);
            case "projects" -> Applicability.everyOf(AccessScope.Type.PROJECT);
            case "everywhere" -> Applicability.ALL;
            default -> throw new AuthorizationProvisioningException(
                "Managed Statements apply to organizations, projects or everywhere, not to " + appliesTo
            );
        };
    }

    private @Nullable String initialPasswordHash(@Nullable String rawPassword) {
        return rawPassword == null || rawPassword.isBlank() ? null : this.passwords.encode(rawPassword);
    }

    private static <T> Map<String, T> unique(List<T> values, Function<T, String> key, String type) {
        Map<String, T> result = new LinkedHashMap<>();
        for (T value : values) {
            String code = key.apply(value);
            if (result.putIfAbsent(code, value) != null) {
                throw new AuthorizationProvisioningException("Duplicate managed " + type + ": " + code);
            }
        }
        return result;
    }

    private static <T> void requireActiveReferences(
        List<String> references,
        Map<String, T> definitions,
        Function<T, Boolean> absent,
        String type
    ) {
        for (String reference : references) {
            T definition = definitions.get(reference);
            if (definition == null || absent.apply(definition)) {
                throw new AuthorizationProvisioningException(
                    "Managed " + type + " reference does not resolve to an active resource: " + reference
                );
            }
        }
    }
}
