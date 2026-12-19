package io.taskmigo.identity.user.application;

import java.util.Optional;
import java.util.UUID;

/// Persists each User's interface-language setting.
public interface UserLanguageRepository {
    Optional<String> find(UUID userId);

    void save(UUID userId, String language);
}
