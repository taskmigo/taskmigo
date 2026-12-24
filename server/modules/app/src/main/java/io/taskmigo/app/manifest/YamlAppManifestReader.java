package io.taskmigo.app.manifest;

import io.taskmigo.app.application.AppManifestReader;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.app.domain.AppManifestException;
import java.util.List;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.dataformat.yaml.YAMLFactory;
import tools.jackson.dataformat.yaml.YAMLMapper;

/// Reads a manifest from YAML and refuses unknown or repeated keys, so that a typing mistake is never ignored.
public final class YamlAppManifestReader implements AppManifestReader {

    private final YAMLMapper yaml = YAMLMapper.builder(
        YAMLFactory.builder().enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION).build()
    )
        .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
        .build();

    @Override
    public AppManifest read(String source) {
        Source manifest;
        try {
            manifest = this.yaml.readValue(source, Source.class);
        } catch (JacksonException exception) {
            throw new AppManifestException("App manifest cannot be read: " + exception.getMessage(), exception);
        }
        return AppManifest.of(
            manifest.schemaVersion(),
            manifest.id(),
            manifest.version(),
            manifest.name(),
            manifest.pages() == null ? List.of() : manifest.pages()
        );
    }

    private record Source(
        @Nullable Integer schemaVersion,
        @Nullable String id,
        @Nullable String version,
        @Nullable String name,
        @Nullable List<AppManifest.PageDeclaration> pages
    ) {}
}
