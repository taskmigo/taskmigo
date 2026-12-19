package io.taskmigo.identity.user.application;

import io.taskmigo.identity.user.application.api.UserLanguageService;
import java.util.Set;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Validates and stores a User's interface-language setting.
@Transactional
public class DefaultUserLanguageService implements UserLanguageService {

    private static final Set<String> SUPPORTED = Set.of(PROVIDER, "en", "vi", "ja");

    private final UserLanguageRepository languages;

    public DefaultUserLanguageService(UserLanguageRepository languages) {
        this.languages = languages;
    }

    @Override
    @Transactional(readOnly = true)
    public String find(UUID userId) {
        return this.languages.find(userId).orElse(PROVIDER);
    }

    @Override
    public void set(UUID userId, String language) {
        if (!SUPPORTED.contains(language)) {
            throw new IllegalArgumentException("Unsupported language: " + language);
        }
        this.languages.save(userId, language);
    }
}
