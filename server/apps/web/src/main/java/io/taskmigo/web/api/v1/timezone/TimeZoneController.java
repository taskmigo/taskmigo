package io.taskmigo.web.api.v1.timezone;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.identity.user.application.api.TimeZoneService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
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

    private final TimeZoneService timeZones;

    TimeZoneController(TimeZoneService timeZones) {
        this.timeZones = timeZones;
    }

    @GetMapping("/timezones")
    @Operation(operationId = "listTimeZones", summary = "List supported time zones at a common reference instant")
    ResponseEntity<Catalog> catalog() {
        return noStore(Catalog.from(this.timeZones.catalog()));
    }

    @GetMapping("/me/timezone")
    @Operation(operationId = "getTimeZonePreference", summary = "Get the signed-in user's time zone preference")
    ResponseEntity<Preference> get(JwtAuthenticationToken authentication) {
        return noStore(Preference.from(this.timeZones.preference(userId(authentication))));
    }

    @PutMapping(value = "/me/timezone", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(operationId = "setTimeZonePreference", summary = "Set the signed-in user's time zone preference")
    ResponseEntity<Preference> set(@RequestBody SetPreference request, JwtAuthenticationToken authentication) {
        String id = request.timeZone();
        if (id == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).cacheControl(CacheControl.noStore()).build();
        }
        try {
            return noStore(Preference.from(this.timeZones.setPreference(userId(authentication), id)));
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).cacheControl(CacheControl.noStore()).build();
        }
    }

    @PostMapping(value = "/timezones/convert", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
        operationId = "convertTimeZones",
        summary = "Resolve a batch of instant, local time and calendar day values"
    )
    ResponseEntity<Conversion> convert(@Valid @RequestBody ConversionRequest request) {
        String id = request.timeZone();
        if (id == null) {
            return ResponseEntity.badRequest().build();
        }
        try {
            return noStore(
                Conversion.from(
                    this.timeZones.convert(
                        id,
                        request.instants() == null ? List.of() : request.instants(),
                        request.localTimes() == null ? List.of() : request.localTimes(),
                        request.dates() == null ? List.of() : request.dates()
                    )
                )
            );
        } catch (IllegalArgumentException | DateTimeException exception) {
            return ResponseEntity.badRequest().build();
        }
    }

    private static UUID userId(JwtAuthenticationToken authentication) {
        return UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id")));
    }

    private static <T> ResponseEntity<T> noStore(T value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(value);
    }

    record Catalog(String tzdbVersion, Instant referenceInstant, List<TimeZone> timezones) {
        static Catalog from(TimeZoneService.Catalog result) {
            return new Catalog(
                result.tzdbVersion(),
                result.referenceInstant(),
                result.timezones().stream().map(TimeZone::from).toList()
            );
        }
    }

    record TimeZone(String id, String offset, String standardOffset, boolean daylightSaving, boolean fixedOffset) {
        static TimeZone from(TimeZoneService.TimeZone result) {
            return new TimeZone(
                result.id(),
                result.offset(),
                result.standardOffset(),
                result.daylightSaving(),
                result.fixedOffset()
            );
        }
    }

    record Preference(
        String timeZone,
        String effectiveTimeZone,
        boolean unavailable,
        boolean editable,
        String tzdbVersion,
        Instant referenceInstant,
        String offset,
        LocalDateTime localTime
    ) {
        static Preference from(TimeZoneService.Preference result) {
            return new Preference(
                result.timeZone(),
                result.effectiveTimeZone(),
                result.unavailable(),
                result.editable(),
                result.tzdbVersion(),
                result.referenceInstant(),
                result.offset(),
                result.localTime()
            );
        }
    }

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
    ) {
        static Conversion from(TimeZoneService.Conversion result) {
            return new Conversion(
                result.tzdbVersion(),
                result.instants().stream().map(InstantValue::from).toList(),
                result.localTimes().stream().map(LocalValue::from).toList(),
                result.dates().stream().map(DayValue::from).toList()
            );
        }
    }

    record InstantValue(Instant instant, LocalDateTime localTime, String offset) {
        static InstantValue from(TimeZoneService.InstantValue result) {
            return new InstantValue(result.instant(), result.localTime(), result.offset());
        }
    }

    record LocalValue(LocalDateTime localTime, List<Occurrence> occurrences) {
        static LocalValue from(TimeZoneService.LocalValue result) {
            return new LocalValue(result.localTime(), result.occurrences().stream().map(Occurrence::from).toList());
        }
    }

    record Occurrence(String offset, Instant instant) {
        static Occurrence from(TimeZoneService.Occurrence result) {
            return new Occurrence(result.offset(), result.instant());
        }
    }

    record DayValue(LocalDate date, Instant start, Instant endExclusive, String startOffset, String endOffset) {
        static DayValue from(TimeZoneService.DayValue result) {
            return new DayValue(
                result.date(),
                result.start(),
                result.endExclusive(),
                result.startOffset(),
                result.endOffset()
            );
        }
    }
}
