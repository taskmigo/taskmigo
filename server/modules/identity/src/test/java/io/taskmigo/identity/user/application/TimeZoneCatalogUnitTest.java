package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.identity.user.application.api.TimeZoneRules;
import java.time.Instant;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("feature/general")
@Tag("feature/people")
class TimeZoneCatalogUnitTest {

    private final TimeZoneCatalog catalog = new TimeZoneCatalog();

    /// Verifies that the packaged rules include the changes that took effect in 2026.
    /// Given: places whose offset changed in the IANA releases 2026c to 2026f.
    /// Expect: the offset that applies there on 2026-12-25; older rules are one hour off.
    @Tag("testcase:GENERAL-TC-0029:EzU07FkK")
    @ParameterizedTest
    @CsvSource({
        "America/Winnipeg, -5",
        "America/Edmonton, -6",
        "Africa/Casablanca, 0",
        "America/Havana, -4",
        "Asia/Ho_Chi_Minh, 7",
        "UTC, 0",
    })
    @Tag("requirement:GENERAL-AC-0009")
    @DisplayName("knows the offsets of the current IANA release")
    void shouldKnowCurrentOffsetWhenRulesChangedIn2026(String name, int hours) {
        // Arrange
        Instant instant = Instant.parse("2026-12-25T03:00:00Z");
        // Act
        TimeZoneRules zone = this.catalog.find(name).orElseThrow();
        // Assert
        assertThat(this.catalog.version()).isGreaterThanOrEqualTo("2026f");
        assertThat(zone.offsetAt(instant)).isEqualTo(hours * 3600);
    }

    /// Verifies the offset right before and at a daylight saving change.
    /// Given: the change in New York on 2026-03-08 at 07:00 UTC.
    /// Expect: standard time until the second before, daylight saving time from that second.
    @Tag("testcase:GENERAL-TC-0028:GajghoKP")
    @ParameterizedTest
    @CsvSource({ "2026-03-08T06:59:59Z, -5", "2026-03-08T07:00:00Z, -4", "2026-12-20T00:30:00Z, -5" })
    @Tag("requirement:GENERAL-FR-0004")
    @DisplayName("applies a change from its exact second")
    void shouldApplyChangeWhenItsSecondIsReached(String instant, int hours) {
        // Arrange
        TimeZoneRules zone = this.catalog.find("America/New_York").orElseThrow();
        // Act
        int offset = zone.offsetAt(Instant.parse(instant));
        // Assert
        assertThat(offset).isEqualTo(hours * 3600);
    }

    /// Verifies that an old name leads to the current one.
    /// Given: a former name of a supported place, or of UTC.
    /// Expect: the entry with the current name, and no entry of its own for the old one.
    @Tag("testcase:GENERAL-TC-0031:uQH-ZZlQ")
    @ParameterizedTest
    @CsvSource({ "Asia/Saigon, Asia/Ho_Chi_Minh", "Asia/Calcutta, Asia/Kolkata", "Etc/UTC, UTC" })
    @Tag("requirement:GENERAL-AC-0008")
    @DisplayName("finds a place by its former name")
    void shouldFindCurrentNameWhenFormerNameIsGiven(String formerName, String name) {
        // Act
        TimeZoneRules zone = this.catalog.find(formerName).orElseThrow();
        // Assert
        assertThat(zone.name()).isEqualTo(name);
        assertThat(this.catalog.zones()).extracting(TimeZoneRules::name).contains(name).doesNotContain(formerName);
    }

    /// Verifies that technical names are not offered.
    /// Given: a name that stands for an offset or a rule instead of a place.
    /// Expect: no time zone.
    @Tag("testcase:GENERAL-TC-0031:uQH-ZZlQ")
    @ParameterizedTest
    @ValueSource(strings = { "Etc/GMT+7", "EST5EDT", "Factory", "+07:00", "" })
    @Tag("requirement:GENERAL-FR-0004")
    @DisplayName("does not support technical names")
    void shouldFindNothingWhenNameIsTechnical(String name) {
        // Act + Assert
        assertThat(this.catalog.find(name)).isEmpty();
    }

    /// Verifies that places that share rules stay apart.
    /// Given: Oslo and Berlin, which have had the same time since 1980.
    /// Expect: both are offered, in the order of their names.
    @Tag("testcase:GENERAL-TC-0031:uQH-ZZlQ")
    @Test
    @Tag("requirement:GENERAL-FR-0004")
    @DisplayName("lists every place once, ordered by name")
    void shouldListEveryPlaceOnce() {
        // Act
        var names = this.catalog.zones().stream().map(TimeZoneRules::name).toList();
        // Assert
        assertThat(names).contains("Europe/Oslo", "Europe/Berlin").doesNotHaveDuplicates().isSorted();
    }
}
