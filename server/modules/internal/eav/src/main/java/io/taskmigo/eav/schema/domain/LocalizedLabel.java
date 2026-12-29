package io.taskmigo.eav.schema.domain;

import io.taskmigo.foundation.GraphemeCount;
import io.taskmigo.foundation.HumanName;
import io.taskmigo.foundation.SupportedLanguages;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/// Holds the explicitly provided display labels of one definition, keyed by supported language.
///
/// The default language is mandatory. A blank optional translation means the translation is absent; the fallback to the
/// default language is resolved on display and never stored.
public record LocalizedLabel(Map<String, String> values) {
    /// Longest label in characters, counted like every other text length.
    public static final int MAX_LENGTH = 200;

    public LocalizedLabel {
        values = normalize(Objects.requireNonNull(values));
    }

    /// Creates a label that has only the mandatory default-language text.
    public static LocalizedLabel of(String text) {
        return new LocalizedLabel(Map.of(SupportedLanguages.DEFAULT, text));
    }

    /// Creates a label from text that a person enters: each text is normalized and checked like every name that people
    /// read. Stored labels are read with the constructor, so that reading them cannot fail on these rules.
    public static LocalizedLabel entered(Map<String, ? extends @Nullable String> values) {
        Map<String, String> normalized = new LinkedHashMap<>();
        values.forEach((language, text) -> normalized.put(language, enteredText(language, text)));
        return new LocalizedLabel(normalized);
    }

    /// Returns the default-language text.
    public String defaultText() {
        return Objects.requireNonNull(this.values.get(SupportedLanguages.DEFAULT));
    }

    /// Applies per-language changes: an omitted language is kept, and a null or blank translation is removed.
    public LocalizedLabel patch(Map<String, ? extends @Nullable String> changes) {
        Map<String, String> patched = new LinkedHashMap<>(this.values);
        changes.forEach((language, text) -> patched.put(language, text == null ? "" : enteredText(language, text)));
        return new LocalizedLabel(patched);
    }

    private static String enteredText(String language, @Nullable String text) {
        if (text == null || HumanName.isBlank(text)) {
            return "";
        }
        if (HumanName.isTooLongToRead(text)) {
            throw new IllegalArgumentException("EAV label in language '" + language + "' is too long");
        }
        return HumanName.normalize(text).orElseThrow(() ->
            new IllegalArgumentException(
                "EAV label in language '" + language + "' holds characters that a name cannot use"
            )
        );
    }

    private static Map<String, String> normalize(Map<String, String> values) {
        for (String language : values.keySet()) {
            if (!SupportedLanguages.ALL.contains(language)) {
                throw new IllegalArgumentException("EAV label language is not supported: " + language);
            }
        }
        Map<String, String> ordered = new LinkedHashMap<>();
        for (String language : SupportedLanguages.ALL) {
            String text = values.get(language);
            if (text != null && !text.isBlank()) {
                if (GraphemeCount.of(text) > MAX_LENGTH) {
                    throw new IllegalArgumentException(
                        "EAV label in language '" + language + "' must contain at most " + MAX_LENGTH + " characters"
                    );
                }
                ordered.put(language, text);
            }
        }
        if (!ordered.containsKey(SupportedLanguages.DEFAULT)) {
            throw new IllegalArgumentException(
                "EAV label must contain nonblank text in language '" + SupportedLanguages.DEFAULT + "'"
            );
        }
        return Collections.unmodifiableMap(ordered);
    }
}
