package io.taskmigo.identity.user.application.api;

import java.util.UUID;

/// Defines the published API for a User's own display preferences.
public interface UserDisplayService {
    /// The accent color used until the User chooses one.
    String DEFAULT_THEME_COLOR = "indigo";

    /// The content width used until the User chooses one.
    String DEFAULT_PAGE_WIDTH = "container";

    /// Returns the User's stored preferences, or the defaults when nothing is stored.
    UserDisplay find(UUID userId);

    /// Stores the User's preferences.
    ///
    /// @throws IllegalArgumentException when a value is not one the product offers
    void set(UUID userId, UserDisplay display);
}
