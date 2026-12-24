package io.taskmigo.migration.reconciliation.app;

import io.taskmigo.migration.resource.MigrationYamlReader;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.stereotype.Component;

/// Loads the manifests of the apps that come with the product.
@Component
public class BuiltInAppLoader {

    private static final List<String> APPS = List.of("access", "people", "system", "ticket");

    private final MigrationYamlReader resources;

    public BuiltInAppLoader(MigrationYamlReader resources) {
        this.resources = resources;
    }

    /// Returns the YAML source of every manifest.
    public List<String> load() {
        return APPS.stream()
            .map(id ->
                new String(this.resources.read("reconciliation/apps/" + id + "/manifest.yaml"), StandardCharsets.UTF_8)
            )
            .toList();
    }
}
