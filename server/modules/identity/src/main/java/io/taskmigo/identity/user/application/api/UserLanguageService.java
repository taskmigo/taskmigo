package io.taskmigo.identity.user.application.api;

import java.util.UUID;

/// Defines the published API for a User's own interface-language setting.
public interface UserLanguageService {
    /// The setting that follows the language reported by the sign-in provider.
    String PROVIDER = "provider";

    /// Returns the User's stored setting: `provider` or one supported language code. Defaults to `provider`.
    String find(UUID userId);

    /// Stores the User's setting.
    ///
    /// @throws IllegalArgumentException when the value is neither `provider` nor a supported language
    void set(UUID userId, String language);
}
