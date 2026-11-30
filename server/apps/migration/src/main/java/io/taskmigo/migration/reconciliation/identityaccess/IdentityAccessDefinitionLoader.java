package io.taskmigo.migration.reconciliation.identityaccess;

import io.taskmigo.migration.resource.MigrationYamlReader;
import java.util.List;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;

/// Loads managed Identity and Access Control declarations and resolves initial credentials.
@Component
public final class IdentityAccessDefinitionLoader {

    private static final String PREFIX = "reconciliation/identity-access/";

    private final MigrationYamlReader yaml;
    private final Environment environment;

    public IdentityAccessDefinitionLoader(MigrationYamlReader yaml, Environment environment) {
        this.yaml = yaml;
        this.environment = environment;
    }

    public IdentityAccessDefinition load() {
        List<IdentityAccessDefinition.User> users = this.yaml
            .readList(PREFIX + "users.yaml", new TypeReference<List<IdentityAccessDefinition.User>>() {})
            .stream()
            .map(this::resolveUser)
            .toList();
        return new IdentityAccessDefinition(
            users,
            this.yaml.readList(PREFIX + "roles.yaml", new TypeReference<>() {}),
            this.yaml.readList(PREFIX + "statements.yaml", new TypeReference<>() {}),
            this.yaml.readList(PREFIX + "groups.yaml", new TypeReference<>() {})
        );
    }

    private IdentityAccessDefinition.User resolveUser(IdentityAccessDefinition.User user) {
        String password =
            user.password() == null ? null : this.environment.resolveRequiredPlaceholders(user.password());
        return new IdentityAccessDefinition.User(
            user.username(),
            password,
            user.emails(),
            user.firstName(),
            user.lastName(),
            user.roles(),
            user.groups(),
            user.absent()
        );
    }
}
