package io.taskmigo.web.api.v1.timezone;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.identity.user.SystemUser;
import io.taskmigo.identity.user.TimeZoneRules;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.identity.user.application.api.UserTimeZoneService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/// Exposes Java's current time zone rules without depending on a client's native TZDB.
@RestController
@RequestMapping(version = "1", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Time zone")
class TimeZoneController {

    private final UserTimeZoneService preferences;

    private final UserService users;

    TimeZoneController(UserTimeZoneService preferences, UserService users) {
        this.preferences = preferences;
        this.users = users;
    }

    @GetMapping("/timezones")
    @Operation(summary = "List supported time zones at a common reference instant")
    ResponseEntity<Catalog> catalog() {
        Instant reference = Instant.now();
        List<TimeZone> zones = TimeZoneRules.ids()
            .stream()
            .map(id -> entry(id, reference))
            .toList();
        return noStore(new Catalog(TimeZoneRules.version(), reference, zones));
    }

    @GetMapping("/me/timezone")
    @Operation(summary = "Get the signed-in user's time zone preference")
    ResponseEntity<Preference> get(JwtAuthenticationToken authentication) {
        UUID id = userId(authentication);
        boolean editable = !SystemUser.USERNAME.equals(this.users.require(id).username());
        return noStore(preference(editable ? this.preferences.find(id) : TimeZoneRules.DEFAULT_ID, editable));
    }

    @PutMapping(value = "/me/timezone", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Set the signed-in user's time zone preference")
    ResponseEntity<Preference> set(@RequestBody SetPreference request, JwtAuthenticationToken authentication) {
        String id = request.timeZone();
        if (id == null || !TimeZoneRules.supports(id)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).cacheControl(CacheControl.noStore()).build();
        }
        this.preferences.set(userId(authentication), id);
        return noStore(preference(id, true));
    }

    @PostMapping(value = "/timezones/convert", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Resolve a batch of instant, local time and calendar day values")
    ResponseEntity<Conversion> convert(@Valid @RequestBody ConversionRequest request) {
        String id = request.timeZone();
        if (id == null || !TimeZoneRules.supports(id)) {
            return ResponseEntity.badRequest().build();
        }
        List<Instant> instants = request.instants() == null ? List.of() : request.instants();
        List<LocalDateTime> locals = request.localTimes() == null ? List.of() : request.localTimes();
        List<LocalDate> dates = request.dates() == null ? List.of() : request.dates();
        if (instants.size() + locals.size() + dates.size() > 500) {
            return ResponseEntity.badRequest().build();
        }
        var zone = TimeZoneRules.require(id);
        try {
            return noStore(
                new Conversion(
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
                                    .map(offset ->
                                        new Occurrence(offsetText(offset), TimeZoneRules.resolve(id, local, offset))
                                    )
                                    .toList()
                            )
                        )
                        .toList(),
                    dates
                        .stream()
                        .map(date ->
                            new DayValue(
                                date,
                                TimeZoneRules.dayStart(id, date),
                                TimeZoneRules.dayStart(id, date.plusDays(1)),
                                offsetText(TimeZoneRules.offset(id, TimeZoneRules.dayStart(id, date))),
                                offsetText(TimeZoneRules.offset(id, TimeZoneRules.dayStart(id, date.plusDays(1))))
                            )
                        )
                        .toList()
                )
            );
        } catch (DateTimeException exception) {
            return ResponseEntity.badRequest().build();
        }
    }

    private static Preference preference(String stored, boolean editable) {
        String effective = TimeZoneRules.supports(stored) ? stored : TimeZoneRules.DEFAULT_ID;
        Instant reference = Instant.now();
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

    private static String offsetText(ZoneOffset offset) {
        return offset.equals(ZoneOffset.UTC) ? "+00:00" : offset.getId();
    }

    private static UUID userId(JwtAuthenticationToken authentication) {
        return UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id")));
    }

    private static <T> ResponseEntity<T> noStore(T value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(value);
    }

    record Catalog(String tzdbVersion, Instant referenceInstant, List<TimeZone> timezones) {}

    record TimeZone(String id, String offset, String standardOffset, boolean daylightSaving, boolean fixedOffset) {}

    record Preference(
        String timeZone,
        String effectiveTimeZone,
        boolean unavailable,
        boolean editable,
        String tzdbVersion,
        Instant referenceInstant,
        String offset,
        LocalDateTime localTime
    ) {}

    record SetPreference(@Nullable String timeZone) {}

    record ConversionRequest(
        @Nullable String timeZone,
        @Nullable List<@NotNull Instant> instants,
        @Nullable List<@NotNull LocalDateTime> localTimes,
        @Nullable List<@NotNull LocalDate> dates
    ) {}

    record Conversion(
        String tzdbVersion,
        List<InstantValue> instants,
        List<LocalValue> localTimes,
        List<DayValue> dates
    ) {}

    record InstantValue(Instant instant, LocalDateTime localTime, String offset) {}

    record LocalValue(LocalDateTime localTime, List<Occurrence> occurrences) {}

    record Occurrence(String offset, Instant instant) {}

    record DayValue(LocalDate date, Instant start, Instant endExclusive, String startOffset, String endOffset) {}
}
