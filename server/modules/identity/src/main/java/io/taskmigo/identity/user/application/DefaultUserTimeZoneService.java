package io.taskmigo.identity.user.application;

import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.application.api.TimeZoneRules;
import io.taskmigo.identity.user.application.api.UserTimeZone;
import io.taskmigo.identity.user.application.api.UserTimeZoneService;
import java.util.List;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Validates and stores the time zone a User chose.
@Transactional
public class DefaultUserTimeZoneService implements UserTimeZoneService {

    private final UserTimeZoneRepository timeZones;
    private final TimeZoneCatalog catalog;

    public DefaultUserTimeZoneService(UserTimeZoneRepository timeZones, TimeZoneCatalog catalog) {
        this.timeZones = timeZones;
        this.catalog = catalog;
    }

    @Override
    @Transactional(readOnly = true)
    public UserTimeZone find(UUID userId) {
        String stored = this.timeZones.find(userId).orElse(null);
        TimeZoneRules rules = stored == null ? null : this.catalog.find(stored).orElse(null);
        // A place that was renamed since the choice is reported under its current name.
        return rules == null ? new UserTimeZone(stored, this.catalog.utc()) : new UserTimeZone(rules.name(), rules);
    }

    @Override
    public void set(UUID userId, String name) {
        TimeZoneRules rules = this.catalog
            .find(name)
            .orElseThrow(() -> new UserException(UserException.Type.INVALID_INPUT, "Unsupported time zone: " + name));
        this.timeZones.save(userId, rules.name());
    }

    @Override
    @Transactional(readOnly = true)
    public List<TimeZoneRules> supported() {
        return this.catalog.zones();
    }
}
