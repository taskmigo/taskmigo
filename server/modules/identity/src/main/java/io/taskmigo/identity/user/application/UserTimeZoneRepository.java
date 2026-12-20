package io.taskmigo.identity.user.application;

import java.util.Optional;
import java.util.UUID;

/// Persists each User's time zone setting.
public interface UserTimeZoneRepository {
    Optional<String> find(UUID userId);

    void save(UUID userId, String timeZone);
}
