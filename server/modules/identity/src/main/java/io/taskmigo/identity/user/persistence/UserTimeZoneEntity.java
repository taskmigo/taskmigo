package io.taskmigo.identity.user.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "user_time_zone_preferences")
@SuppressWarnings("NotNullFieldNotInitialized")
public class UserTimeZoneEntity {

    @Id
    @Column(name = "user_id")
    UUID userId;

    @Column(nullable = false, name = "time_zone", length = 128)
    String timeZone;

    protected UserTimeZoneEntity() {}

    UserTimeZoneEntity(UUID userId, String timeZone) {
        this.userId = userId;
        this.timeZone = timeZone;
    }

    String timeZone() {
        return this.timeZone;
    }

    void timeZone(String timeZone) {
        this.timeZone = timeZone;
    }
}
