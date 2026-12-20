package io.taskmigo.identity.user.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.zone.ZoneRulesProvider;
import java.util.List;
import java.util.stream.Stream;

/// Resolves named time zones using the Java runtime's authoritative TZDB.
public final class TimeZoneRules {

    public static final String DEFAULT_ID = "UTC";

    private TimeZoneRules() {}

    /// Includes UTC and Java-supported region IDs (including recognized region aliases).
    /// Rejects fixed-offset strings and ambiguous legacy abbreviations.
    public static boolean supports(String id) {
        return DEFAULT_ID.equals(id) || (id.contains("/") && ZoneId.getAvailableZoneIds().contains(id));
    }

    public static String version() {
        return ZoneRulesProvider.getVersions("Europe/Paris").lastKey();
    }

    public static List<String> ids() {
        return Stream.concat(
            Stream.of(DEFAULT_ID),
            ZoneId.getAvailableZoneIds()
                .stream()
                .filter(id -> id.contains("/"))
                .sorted()
        ).toList();
    }

    public static ZoneId require(String id) {
        if (!supports(id)) {
            throw new IllegalArgumentException("Unsupported time zone");
        }
        return ZoneId.of(id);
    }

    /// Resolves the offset at the represented instant, not the current offset.
    public static ZoneOffset offset(String id, Instant instant) {
        return require(id).getRules().getOffset(instant);
    }

    /// Returns zero candidates for a gap, one normally, or two during an overlap.
    public static List<ZoneOffset> validOffsets(String id, LocalDateTime local) {
        return require(id).getRules().getValidOffsets(local);
    }

    /// Resolves local input only when the supplied occurrence is valid in this zone.
    public static Instant resolve(String id, LocalDateTime local, ZoneOffset offset) {
        if (!validOffsets(id, local).contains(offset)) {
            throw new IllegalArgumentException("Invalid local time or UTC offset");
        }
        return local.toInstant(offset);
    }

    /// Returns the start of a local day, including transitions at midnight.
    public static Instant dayStart(String id, LocalDate date) {
        return date.atStartOfDay(require(id)).toInstant();
    }
}
