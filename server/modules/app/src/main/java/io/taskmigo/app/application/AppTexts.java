package io.taskmigo.app.application;

import com.google.re2j.Matcher;
import com.google.re2j.Pattern;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.app.domain.AppManifestException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/// The texts of an app in one language. A missing translation shows the default language of the app.
final class AppTexts {

    private static final Pattern TRANSLATION = Pattern.compile("\\$t\\(([A-Za-z][A-Za-z0-9_.]*)\\)");

    private final Map<String, Object> messages;

    private AppTexts(Map<String, Object> messages) {
        this.messages = messages;
    }

    /// Reads the texts of a language. An unsupported language gives the default one.
    ///
    /// @param files the files of the app; it must have those that [#files] returns
    static AppTexts read(AppManifest manifest, String locale, Map<String, String> files, AppSourceReader reader) {
        return new AppTexts(
            files(manifest, locale)
                .stream()
                .map(file ->
                    reader.mapping(
                        Objects.requireNonNull(files.get(file), "An installed app has every file it declares")
                    )
                )
                .reduce(Map.of(), AppTexts::merge)
        );
    }

    /// Returns the files that hold the texts of a language, the default language first.
    static List<String> files(AppManifest manifest, String locale) {
        AppManifest.Locales locales = manifest.locales();
        if (locales == null) {
            return List.of();
        }
        return Stream.of(locales.defaultLocale(), locale)
            .filter(locales.supported()::contains)
            .distinct()
            .map(AppManifest.Locales::file)
            .toList();
    }

    /// Replaces the default texts by the translated ones, key by key.
    private static Map<String, Object> merge(Map<String, Object> defaults, Map<String, Object> translations) {
        Map<String, Object> merged = new LinkedHashMap<>(defaults);
        translations.forEach((key, value) ->
            merged.merge(key, value, (fallback, translated) ->
                fallback instanceof Map<?, ?> texts && translated instanceof Map<?, ?> translatedTexts
                    ? merge(nested(texts), nested(translatedTexts))
                    : translated
            )
        );
        return merged;
    }

    private static Map<String, Object> nested(Map<?, ?> value) {
        Map<String, Object> texts = new LinkedHashMap<>();
        value.forEach((key, text) -> texts.put(String.valueOf(key), text));
        return texts;
    }

    Map<String, Object> messages() {
        return this.messages;
    }

    /// Turns a text of the manifest into what the user reads. `$t(key)` is a translation, `$$` writes a dollar sign,
    /// and everything else is shown as written.
    ///
    /// @throws AppManifestException when the text refers to something that does not exist
    String resolve(String text) {
        if (!text.startsWith("$")) {
            return text;
        }
        if (text.startsWith("$$")) {
            return text.substring(1);
        }
        Matcher translation = TRANSLATION.matcher(text);
        if (
            translation.matches() &&
            find(this.messages, Objects.requireNonNull(translation.group(1))) instanceof String translated
        ) {
            return translated;
        }
        throw new AppManifestException("The text " + text + " does not exist");
    }

    private static @Nullable Object find(Map<?, ?> texts, String key) {
        int dot = key.indexOf('.');
        if (dot < 0) {
            return texts.get(key);
        }
        return texts.get(key.substring(0, dot)) instanceof Map<?, ?> group ? find(group, key.substring(dot + 1)) : null;
    }
}
