package io.taskmigo.identity.user.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// One row of account settings per User: interface language, theme color and time zone.
@Entity
@Table(name = "user_settings")
@SuppressWarnings("NotNullFieldNotInitialized")
public class UserSettingsEntity {

    static final String DEFAULT_LANGUAGE = "provider";
    static final String DEFAULT_THEME_COLOR = "indigo";

    @Id
    @Column(name = "user_id")
    UUID userId;

    @Column(nullable = false, length = 16)
    String language;

    @Column(name = "theme_color", nullable = false, length = 16)
    String themeColor;

    /// Null until the User chooses a time zone.
    @Column(name = "time_zone", length = 64)
    @Nullable
    String timeZone;

    protected UserSettingsEntity() {}

    UserSettingsEntity(UUID userId) {
        this.userId = userId;
        this.language = DEFAULT_LANGUAGE;
        this.themeColor = DEFAULT_THEME_COLOR;
    }

    String language() {
        return this.language;
    }

    void language(String language) {
        this.language = language;
    }

    String themeColor() {
        return this.themeColor;
    }

    void themeColor(String themeColor) {
        this.themeColor = themeColor;
    }

    @Nullable
    String timeZone() {
        return this.timeZone;
    }

    void timeZone(String timeZone) {
        this.timeZone = timeZone;
    }
}
