package io.taskmigo.identity.user.persistence;

import io.taskmigo.identity.user.application.UserDisplayRepository;
import io.taskmigo.identity.user.application.api.UserDisplay;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/// Persists display preferences through JPA.
@Repository
class JpaUserDisplayStore implements UserDisplayRepository {

    private final JpaUserSettingsRepository settings;
    private final JpaUserSettingsStore store;

    JpaUserDisplayStore(JpaUserSettingsRepository settings, JpaUserSettingsStore store) {
        this.settings = settings;
        this.store = store;
    }

    @Override
    public Optional<UserDisplay> find(UUID userId) {
        return this.settings.findById(userId).map(entity -> new UserDisplay(entity.themeColor()));
    }

    @Override
    public void save(UUID userId, UserDisplay display) {
        this.store.change(userId, settings -> settings.themeColor(display.themeColor()));
    }
}
