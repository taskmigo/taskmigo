package io.taskmigo.migration.resource;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.dataformat.yaml.YAMLMapper;

/// Reads bundled migration YAML without interpreting domain definitions.
@Component
public final class MigrationYamlReader {

    private final YAMLMapper yaml = YAMLMapper.builder().build();

    public <T> List<T> readList(String path, TypeReference<List<T>> type) {
        return List.copyOf(this.yaml.readValue(this.read(path), type));
    }

    public Map<String, Object> readMap(byte[] source) {
        return this.yaml.readValue(source, new TypeReference<>() {});
    }

    public byte[] read(String path) {
        var resource = new ClassPathResource("migration/" + path);
        try (var input = resource.getInputStream()) {
            return input.readAllBytes();
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to load migration resource: " + path, exception);
        }
    }
}
