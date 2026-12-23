package io.taskmigo.eav.schema.domain;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/// Defines one allowed ENUM option: a stable key that identifies the value and the labels that display it.
public record EavEnumOption(String key, LocalizedLabel labels) {
    static final String CONSTRAINT = "options";

    /// Matches the capacity of the stored value.
    private static final int MAX_KEY_LENGTH = 200;

    public EavEnumOption {
        Objects.requireNonNull(key);
        Objects.requireNonNull(labels);
        if (key.isBlank() || key.length() > MAX_KEY_LENGTH) {
            throw new IllegalArgumentException(
                "EAV ENUM option key must contain 1 to " + MAX_KEY_LENGTH + " characters"
            );
        }
    }

    /// Reads the options declared by a field's constraints; a field without options yields an empty list.
    public static List<EavEnumOption> from(Map<String, Object> constraints) {
        Object raw = constraints.get(CONSTRAINT);
        if (raw == null) {
            return List.of();
        }
        if (!(raw instanceof Collection<?> declared) || declared.isEmpty()) {
            throw new IllegalArgumentException("EAV ENUM options constraint must be a non-empty collection");
        }
        List<EavEnumOption> options = new ArrayList<>();
        Set<String> keys = new HashSet<>();
        for (Object item : declared) {
            EavEnumOption option = parse(item);
            if (!keys.add(option.key())) {
                throw new IllegalArgumentException("EAV ENUM option keys must be unique: " + option.key());
            }
            options.add(option);
        }
        return List.copyOf(options);
    }

    /// Returns the canonical constraint representation of this option.
    public Map<String, Object> toConstraint() {
        return Map.of("key", this.key, "labels", this.labels.values());
    }

    private static EavEnumOption parse(@Nullable Object raw) {
        if (
            !(raw instanceof Map<?, ?> option) ||
            !option.keySet().equals(Set.of("key", "labels")) ||
            !(option.get("key") instanceof String key) ||
            !(option.get("labels") instanceof Map<?, ?> labels)
        ) {
            throw new IllegalArgumentException("EAV ENUM option must declare exactly a key and its labels");
        }
        Map<String, String> texts = new LinkedHashMap<>();
        labels.forEach((language, text) -> {
            if (!(language instanceof String name) || !(text instanceof String value)) {
                throw new IllegalArgumentException("EAV ENUM option labels must be text: " + key);
            }
            texts.put(name, value);
        });
        return new EavEnumOption(key, new LocalizedLabel(texts));
    }
}
