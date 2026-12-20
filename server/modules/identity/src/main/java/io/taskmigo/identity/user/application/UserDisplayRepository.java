package io.taskmigo.identity.user.application;

import io.taskmigo.identity.user.application.api.UserDisplay;
import java.util.Optional;
import java.util.UUID;

/// Persists each User's display preferences.
public interface UserDisplayRepository {
    Optional<UserDisplay> find(UUID userId);

    void save(UUID userId, UserDisplay display);
}
