package io.taskmigo.identity.user.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class TimeZoneRulesTest {

    @Test
    @DisplayName("uses the approved authoritative TZDB baseline")
    void shouldUseApprovedTzdbVersion() {
        assertThat(TimeZoneRules.version()).isEqualTo("2026b");
    }

    @Test
    @DisplayName("catalog supports named zones and UTC but not abbreviations or offset strings")
    void shouldSupportNamedZonesOnly() {
        assertThat(TimeZoneRules.ids()).contains("UTC", "Asia/Ho_Chi_Minh", "Asia/Kathmandu", "America/New_York");
        assertThat(TimeZoneRules.supports("PST")).isFalse();
        assertThat(TimeZoneRules.supports("+07:00")).isFalse();
        assertThat(TimeZoneRules.supports("Automatic")).isFalse();
        assertThat(TimeZoneRules.version()).isNotBlank();
    }

    @Test
    @DisplayName("uses the represented instant and non-hour offsets")
    void shouldResolveRepresentedInstant() {
        assertThat(TimeZoneRules.offset("America/New_York", Instant.parse("2026-07-01T00:00:00Z"))).isEqualTo(
            ZoneOffset.of("-04:00")
        );
        assertThat(TimeZoneRules.offset("America/New_York", Instant.parse("2026-12-01T00:00:00Z"))).isEqualTo(
            ZoneOffset.of("-05:00")
        );
        assertThat(TimeZoneRules.offset("Asia/Kathmandu", Instant.parse("2026-07-01T00:00:00Z"))).isEqualTo(
            ZoneOffset.of("+05:45")
        );
    }

    @Test
    @DisplayName("rejects gaps and resolves only explicitly selected overlap occurrences")
    void shouldResolveOverlapAndGap() {
        String zone = "America/New_York";
        LocalDateTime gap = LocalDateTime.parse("2026-03-08T02:30");
        LocalDateTime overlap = LocalDateTime.parse("2026-11-01T01:30");
        assertThat(TimeZoneRules.validOffsets(zone, gap)).isEmpty();
        assertThatThrownBy(() -> TimeZoneRules.resolve(zone, gap, ZoneOffset.of("-05:00"))).isInstanceOf(
            IllegalArgumentException.class
        );
        assertThat(TimeZoneRules.validOffsets(zone, overlap)).containsExactly(
            ZoneOffset.of("-04:00"),
            ZoneOffset.of("-05:00")
        );
        assertThat(TimeZoneRules.resolve(zone, overlap, ZoneOffset.of("-04:00"))).isEqualTo(
            Instant.parse("2026-11-01T05:30:00Z")
        );
        assertThat(TimeZoneRules.resolve(zone, overlap, ZoneOffset.of("-05:00"))).isEqualTo(
            Instant.parse("2026-11-01T06:30:00Z")
        );
    }

    @Test
    @DisplayName("calendar day boundaries include daylight saving transitions")
    void shouldResolveLocalDayBoundaries() {
        String zone = "America/New_York";
        LocalDate spring = LocalDate.parse("2026-03-08");
        LocalDate autumn = LocalDate.parse("2026-11-01");
        assertThat(
            Duration.between(TimeZoneRules.dayStart(zone, spring), TimeZoneRules.dayStart(zone, spring.plusDays(1)))
        ).isEqualTo(Duration.ofHours(23));
        assertThat(
            Duration.between(TimeZoneRules.dayStart(zone, autumn), TimeZoneRules.dayStart(zone, autumn.plusDays(1)))
        ).isEqualTo(Duration.ofHours(25));
    }
}
