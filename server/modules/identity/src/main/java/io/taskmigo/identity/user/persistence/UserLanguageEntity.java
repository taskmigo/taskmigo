package io.taskmigo.identity.user.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "user_language_preferences")
@SuppressWarnings("NotNullFieldNotInitialized")
public class UserLanguageEntity {

    @Id
    @Column(name = "user_id")
    UUID userId;

    @Column(nullable = false, length = 16)
    String language;

    protected UserLanguageEntity() {}

    UserLanguageEntity(UUID userId, String language) {
        this.userId = userId;
        this.language = language;
    }

    String language() {
        return this.language;
    }

    void language(String language) {
        this.language = language;
    }
}
