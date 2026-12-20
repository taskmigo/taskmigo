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

    JpaUserDisplayStore(JpaUserSettingsRepository settings) {
        this.settings = settings;
    }

    @Override
    public Optional<UserDisplay> find(UUID userId) {
        return this.settings.findById(userId).map(entity -> new UserDisplay(entity.themeColor()));
    }

    @Override
    public void save(UUID userId, UserDisplay display) {
        UserSettingsEntity entity = this.settings.findById(userId).orElseGet(() -> new UserSettingsEntity(userId));
        entity.themeColor(display.themeColor());
        this.settings.save(entity);
    }
}
