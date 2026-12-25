package io.taskmigo.identity.user.application;

import java.util.Optional;
import java.util.UUID;

/// Persists the time zone each User chose.
public interface UserTimeZoneRepository {
    Optional<String> find(UUID userId);

    void save(UUID userId, String name);
}
