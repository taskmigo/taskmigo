package io.taskmigo.identity.user.application;

import java.util.UUID;

/// Erases everything a User chose in their account settings.
public interface UserSettingsRepository {
    /// Deletes the settings, if the User saved any.
    void delete(UUID userId);
}
