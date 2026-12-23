package io.taskmigo.foundation;

import java.util.List;

/// Lists the interface languages Taskmigo supports, so account settings and localized content share one registry.
///
/// Keep the identifiers aligned with the client's `supportedLocales`.
public final class SupportedLanguages {

    /// The mandatory language of localized content and the fallback for every other language.
    public static final String DEFAULT = "en";

    /// Every supported language identifier, with the default first.
    public static final List<String> ALL = List.of(DEFAULT, "vi", "ja");

    private SupportedLanguages() {}
}
