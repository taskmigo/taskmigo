package io.taskmigo.identity.user.application;

import io.taskmigo.identity.user.SystemUser;
import io.taskmigo.identity.user.application.api.TimeZoneService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.identity.user.application.api.UserTimeZoneService;
import io.taskmigo.identity.user.domain.TimeZoneRules;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

/// Owns timezone use-case orchestration independently of HTTP adapters.
public class DefaultTimeZoneService implements TimeZoneService {

    private static final int MAX_BATCH_SIZE = 500;

    private final UserTimeZoneService preferences;
    private final UserService users;
    private final Clock clock;

    public DefaultTimeZoneService(UserTimeZoneService preferences, UserService users, Clock clock) {
        this.preferences = preferences;
        this.users = users;
        this.clock = clock;
    }

    @Override
    public Catalog catalog() {
        Instant reference = this.clock.instant();
        return new Catalog(
            TimeZoneRules.version(),
            reference,
            TimeZoneRules.ids()
                .stream()
                .map(id -> entry(id, reference))
                .toList()
        );
    }

    @Override
    public Preference preference(UUID userId) {
        boolean editable = this.editable(userId);
        return this.resolvePreference(editable ? this.preferences.find(userId) : TimeZoneRules.DEFAULT_ID, editable);
    }

    @Override
    public Preference setPreference(UUID userId, String timeZone) {
        if (!this.editable(userId)) {
            throw new IllegalArgumentException("Time zone preference is not editable");
        }
        this.preferences.set(userId, timeZone);
        return this.resolvePreference(timeZone, true);
    }

    @Override
    public Conversion convert(String id, List<Instant> instants, List<LocalDateTime> locals, List<LocalDate> dates) {
        if ((long) instants.size() + locals.size() + dates.size() > MAX_BATCH_SIZE) {
            throw new IllegalArgumentException("Time zone conversion batch exceeds limit");
        }
        var zone = TimeZoneRules.require(id);
        return new Conversion(
            TimeZoneRules.version(),
            instants
                .stream()
                .map(instant ->
                    new InstantValue(
                        instant,
                        LocalDateTime.ofInstant(instant, zone),
                        offsetText(TimeZoneRules.offset(id, instant))
                    )
                )
                .toList(),
            locals
                .stream()
                .map(local ->
                    new LocalValue(
                        local,
                        TimeZoneRules.validOffsets(id, local)
                            .stream()
                            .map(offset -> new Occurrence(offsetText(offset), TimeZoneRules.resolve(id, local, offset)))
                            .toList()
                    )
                )
                .toList(),
            dates
                .stream()
                .map(date -> day(id, date))
                .toList()
        );
    }

    private boolean editable(UUID userId) {
        return !SystemUser.USERNAME.equals(this.users.require(userId).username());
    }

    private Preference resolvePreference(String stored, boolean editable) {
        String effective = TimeZoneRules.supports(stored) ? stored : TimeZoneRules.DEFAULT_ID;
        Instant reference = this.clock.instant();
        return new Preference(
            stored,
            effective,
            !stored.equals(effective),
            editable,
            TimeZoneRules.version(),
            reference,
            offsetText(TimeZoneRules.offset(effective, reference)),
            LocalDateTime.ofInstant(reference, TimeZoneRules.require(effective))
        );
    }

    private static TimeZone entry(String id, Instant instant) {
        var rules = TimeZoneRules.require(id).getRules();
        return new TimeZone(
            id,
            offsetText(rules.getOffset(instant)),
            offsetText(rules.getStandardOffset(instant)),
            rules.isDaylightSavings(instant),
            rules.isFixedOffset()
        );
    }

    private static DayValue day(String id, LocalDate date) {
        Instant start = TimeZoneRules.dayStart(id, date);
        Instant end = TimeZoneRules.dayStart(id, date.plusDays(1));
        return new DayValue(
            date,
            start,
            end,
            offsetText(TimeZoneRules.offset(id, start)),
            offsetText(TimeZoneRules.offset(id, end))
        );
    }

    private static String offsetText(ZoneOffset offset) {
        return offset.equals(ZoneOffset.UTC) ? "+00:00" : offset.getId();
    }
}
