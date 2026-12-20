package io.taskmigo.identity.user.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "user_display_preferences")
@SuppressWarnings("NotNullFieldNotInitialized")
public class UserDisplayEntity {

    @Id
    @Column(name = "user_id")
    UUID userId;

    @Column(name = "theme_color", nullable = false, length = 16)
    String themeColor;

    @Column(name = "page_width", nullable = false, length = 16)
    String pageWidth;

    protected UserDisplayEntity() {}

    UserDisplayEntity(UUID userId, String themeColor, String pageWidth) {
        this.userId = userId;
        this.themeColor = themeColor;
        this.pageWidth = pageWidth;
    }

    String themeColor() {
        return this.themeColor;
    }

    String pageWidth() {
        return this.pageWidth;
    }

    void update(String themeColor, String pageWidth) {
        this.themeColor = themeColor;
        this.pageWidth = pageWidth;
    }
}
