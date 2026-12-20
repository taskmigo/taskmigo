package io.taskmigo.identity.user.application;

import io.taskmigo.identity.user.application.api.UserTimeZoneService;
import io.taskmigo.identity.user.domain.TimeZoneRules;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Validates and stores a User's time zone setting.
@Transactional
public class DefaultUserTimeZoneService implements UserTimeZoneService {

    private final UserTimeZoneRepository timeZones;

    public DefaultUserTimeZoneService(UserTimeZoneRepository timeZones) {
        this.timeZones = timeZones;
    }

    @Override
    @Transactional(readOnly = true)
    public String find(UUID userId) {
        return this.timeZones.find(userId).orElse(TimeZoneRules.DEFAULT_ID);
    }

    @Override
    public void set(UUID userId, String timeZone) {
        if (!TimeZoneRules.supports(timeZone)) {
            throw new IllegalArgumentException("Unsupported time zone");
        }
        this.timeZones.save(userId, timeZone);
    }
}
