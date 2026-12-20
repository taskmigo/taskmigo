package io.taskmigo.identity.user.application.api;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/// Published authoritative time zone use cases for authenticated accounts and temporal resolution.
public interface TimeZoneService {
    /// Lists supported named zones at the same backend reference instant.
    Catalog catalog();

    /// Resolves the account preference and its effective fallback at the current backend instant.
    Preference preference(UUID userId);

    /// Changes an eligible account's preference and returns its confirmed value.
    Preference setPreference(UUID userId, String timeZone);

    /// Resolves a bounded batch of instants, local times and calendar day boundaries.
    Conversion convert(String timeZone, List<Instant> instants, List<LocalDateTime> locals, List<LocalDate> dates);

    /// The catalog's authoritative rules version, reference instant and supported entries.
    record Catalog(String tzdbVersion, Instant referenceInstant, List<TimeZone> timezones) {}

    /// A named zone's offset and rule metadata at the reference instant.
    record TimeZone(String id, String offset, String standardOffset, boolean daylightSaving, boolean fixedOffset) {}

    /// The stored and effective preference with its current wall time and offset.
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

    /// Results preserve each input list's order.
    record Conversion(
        String tzdbVersion,
        List<InstantValue> instants,
        List<LocalValue> localTimes,
        List<DayValue> dates
    ) {}

    /// A resolved absolute instant.
    record InstantValue(Instant instant, LocalDateTime localTime, String offset) {}

    /// Zero, one or two valid occurrences of a local time.
    record LocalValue(LocalDateTime localTime, List<Occurrence> occurrences) {}

    /// An explicit valid offset and corresponding instant.
    record Occurrence(String offset, Instant instant) {}

    /// Half-open local calendar-day interval and its boundary offsets.
    record DayValue(LocalDate date, Instant start, Instant endExclusive, String startOffset, String endOffset) {}
}
