package io.taskmigo.web.api.v0.testing;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.core.io.ClassPathResource;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;
import tools.jackson.databind.json.JsonMapper;

/// Installs the Statements, Roles and Groups of the product in a test database.
///
/// It reads the same files as the migration application, so a test proves the access that customers get and not a
/// copy of it. The Role {@code system-operator} of the general web fixture gets its installed definition too.
///
/// @param roles the ids of the installed Roles by code
/// @param groups the ids of the installed Groups by code
public record InstalledAccess(Map<String, UUID> roles, Map<String, UUID> groups) {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    /// Applies the installed definitions under the caller's audit context.
    public static InstalledAccess install(
        AuthorizationProvisioningService authorization,
        GroupProvisioningService groups
    ) {
        Map<String, UUID> statementIds = new HashMap<>();
        for (StatementDefinition statement : read("statements.yaml", StatementDefinition.class)) {
            Api api = statement.target().api();
            Ui ui = statement.target().ui();
            UUID id = authorization
                .reconcileStatement(
                    AccessScope.INSTANCE,
                    new io.taskmigo.authorization.statement.StatementDefinition(
                        statement.code(),
                        statement.description(),
                        Effect.from(statement.effect()),
                        Scope.from(statement.scope()),
                        api == null ? null : api.method(),
                        api == null ? null : api.path(),
                        statement.policy(),
                        applicability(statement.appliesTo()),
                        ui == null ? null : ui.resource()
                    )
                )
                .id();
            statementIds.put(statement.code(), id);
        }

        Map<String, UUID> roleIds = new HashMap<>();
        for (RoleDefinition role : read("roles.yaml", RoleDefinition.class)) {
            UUID id = authorization
                .reconcileRole(
                    AccessScope.INSTANCE,
                    role.code(),
                    role.displayName(),
                    role.description(),
                    ids(role.statements(), statementIds)
                )
                .id();
            roleIds.put(role.code(), id);
        }

        Map<String, UUID> groupIds = new HashMap<>();
        for (GroupDefinition group : read("groups.yaml", GroupDefinition.class)) {
            UUID id = groups
                .reconcileGroup(group.code(), group.displayName(), group.description(), ids(group.roles(), roleIds))
                .id();
            groupIds.put(group.code(), id);
        }

        return new InstalledAccess(Map.copyOf(roleIds), Map.copyOf(groupIds));
    }

    /// Returns the id of an installed Role.
    public UUID role(String code) {
        return Objects.requireNonNull(this.roles.get(code), code);
    }

    /// Returns the id of an installed Group.
    public UUID group(String code) {
        return Objects.requireNonNull(this.groups.get(code), code);
    }

    private static List<UUID> ids(List<String> codes, Map<String, UUID> installed) {
        return codes
            .stream()
            .map(code -> Objects.requireNonNull(installed.get(code), code))
            .toList();
    }

    private static Applicability applicability(@Nullable String appliesTo) {
        return switch (appliesTo) {
            case null -> Applicability.exact(AccessScope.INSTANCE);
            case "organizations" -> Applicability.everyOf(AccessScope.Type.ORGANIZATION);
            case "projects" -> Applicability.everyOf(AccessScope.Type.PROJECT);
            case "everywhere" -> Applicability.ALL;
            default -> throw new IllegalArgumentException(appliesTo);
        };
    }

    /// Reads the definitions of a file, without those that an upgrade removes.
    private static <T> List<T> read(String file, Class<T> type) {
        try (InputStream content = new ClassPathResource("installed-access/" + file).getInputStream()) {
            List<Map<String, Object>> definitions = new Yaml(new SafeConstructor(new LoaderOptions())).load(content);
            return definitions
                .stream()
                .filter(definition -> !Boolean.TRUE.equals(definition.get("absent")))
                .map(definition -> JSON.convertValue(definition, type))
                .toList();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }

    private record StatementDefinition(
        String code,
        @Nullable String description,
        String effect,
        String scope,
        Target target,
        String policy,
        @Nullable String appliesTo
    ) {}

    private record Target(@Nullable Api api, @Nullable Ui ui) {}

    private record Ui(String resource) {}

    private record Api(String method, String path) {}

    private record RoleDefinition(
        String code,
        String displayName,
        @Nullable String description,
        List<String> statements
    ) {}

    private record GroupDefinition(String code, String displayName, @Nullable String description, List<String> roles) {}
}
