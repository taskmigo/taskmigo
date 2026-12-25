package io.taskmigo.identity.user.persistence;

import io.taskmigo.identity.user.application.UserTimeZoneRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/// Persists chosen time zones through JPA.
@Repository
class JpaUserTimeZoneStore implements UserTimeZoneRepository {

    private final JpaUserSettingsRepository settings;
    private final JpaUserSettingsStore store;

    JpaUserTimeZoneStore(JpaUserSettingsRepository settings, JpaUserSettingsStore store) {
        this.settings = settings;
        this.store = store;
    }

    @Override
    public Optional<String> find(UUID userId) {
        return this.settings.findById(userId).flatMap(settings -> Optional.ofNullable(settings.timeZone()));
    }

    @Override
    public void save(UUID userId, String name) {
        this.store.change(userId, settings -> settings.timeZone(name));
    }
}
