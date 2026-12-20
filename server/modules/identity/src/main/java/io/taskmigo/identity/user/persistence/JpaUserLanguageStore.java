package io.taskmigo.identity.user.persistence;

import io.taskmigo.identity.user.application.UserLanguageRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/// Persists interface-language settings through JPA.
@Repository
class JpaUserLanguageStore implements UserLanguageRepository {

    private final JpaUserSettingsRepository settings;

    JpaUserLanguageStore(JpaUserSettingsRepository settings) {
        this.settings = settings;
    }

    @Override
    public Optional<String> find(UUID userId) {
        return this.settings.findById(userId).map(UserSettingsEntity::language);
    }

    @Override
    public void save(UUID userId, String language) {
        UserSettingsEntity entity = this.settings.findById(userId).orElseGet(() -> new UserSettingsEntity(userId));
        entity.language(language);
        this.settings.save(entity);
    }
}
