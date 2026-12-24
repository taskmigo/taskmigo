package io.taskmigo.app.source;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.taskmigo.app.application.AppSourceReader;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.app.domain.AppManifestException;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.dataformat.yaml.YAMLFactory;
import tools.jackson.dataformat.yaml.YAMLMapper;

/// Reads app files from YAML and refuses unknown or repeated keys, so that a typing mistake is never ignored.
public final class YamlAppSourceReader implements AppSourceReader {

    private final YAMLMapper yaml = YAMLMapper.builder(
        YAMLFactory.builder().enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION).build()
    )
        .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
        .build();

    @Override
    public AppManifest manifest(String source) {
        Source manifest = this.read(source, new TypeReference<>() {});
        return AppManifest.of(
            manifest.schemaVersion(),
            manifest.id(),
            manifest.version(),
            manifest.name(),
            manifest.operations() == null ? List.of() : manifest.operations(),
            manifest.locales() == null ? null : manifest.locales().declaration(),
            manifest.pages() == null ? List.of() : manifest.pages()
        );
    }

    @Override
    public Map<String, Object> mapping(String source) {
        return this.read(source, new TypeReference<>() {});
    }

    private <T> T read(String source, TypeReference<T> type) {
        try {
            JsonNode content = this.yaml.readTree(source);
            if (!content.isObject()) {
                throw new AppManifestException("The file must have keys and values");
            }
            return this.yaml.convertValue(content, type);
        } catch (JacksonException exception) {
            throw new AppManifestException("The file cannot be read: " + exception.getMessage(), exception);
        }
    }

    private record Source(
        @Nullable Integer schemaVersion,
        @Nullable String id,
        @Nullable String version,
        @Nullable String name,
        @Nullable List<String> operations,
        @Nullable SourceLocales locales,
        @Nullable List<AppManifest.PageDeclaration> pages
    ) {}

    private record SourceLocales(
        @JsonProperty("default") @Nullable String defaultLocale,
        @Nullable List<String> supported
    ) {
        AppManifest.LocalesDeclaration declaration() {
            return new AppManifest.LocalesDeclaration(this.defaultLocale, this.supported);
        }
    }
}
