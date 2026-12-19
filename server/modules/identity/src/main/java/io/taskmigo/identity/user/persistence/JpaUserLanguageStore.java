package io.taskmigo.identity.user.persistence;

import io.taskmigo.identity.user.application.UserLanguageRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/// Persists interface-language settings through JPA.
@Repository
class JpaUserLanguageStore implements UserLanguageRepository {

    private final JpaUserLanguageRepository languages;

    JpaUserLanguageStore(JpaUserLanguageRepository languages) {
        this.languages = languages;
    }

    @Override
    public Optional<String> find(UUID userId) {
        return this.languages.findById(userId).map(UserLanguageEntity::language);
    }

    @Override
    public void save(UUID userId, String language) {
        UserLanguageEntity entity = this.languages
            .findById(userId)
            .orElseGet(() -> new UserLanguageEntity(userId, language));
        entity.language(language);
        this.languages.save(entity);
    }
}
