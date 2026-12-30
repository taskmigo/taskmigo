package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.application.api.UserTimeZone;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("feature/general")
@Tag("feature/people")
class DefaultUserTimeZoneServiceUnitTest {

    private final UserTimeZoneRepository timeZones = mock(UserTimeZoneRepository.class);
    private final DefaultUserTimeZoneService service = new DefaultUserTimeZoneService(
        this.timeZones,
        new TimeZoneCatalog()
    );

    /// Verifies the default of a User who chose nothing.
    /// Given: no stored time zone.
    /// Expect: nothing is reported as chosen, and the rules of UTC apply.
    @Tag("testcase:GENERAL-TC-0030:M8cUtNsL")
    @Test
    @Tag("requirement:GENERAL-FR-0004")
    @DisplayName("applies UTC until a time zone is chosen")
    void shouldApplyUtcWhenNothingIsStored() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.timeZones.find(id)).thenReturn(Optional.empty());
        // Act
        UserTimeZone timeZone = this.service.find(id);
        // Assert
        assertThat(timeZone.chosen()).isNull();
        assertThat(timeZone.rules().name()).isEqualTo("UTC");
        verify(this.timeZones, never()).save(any(), any());
    }

    /// Verifies that a choice is stored under its current name.
    /// Given: a current or a former name.
    /// Expect: the repository stores the current name.
    @Tag("testcase:GENERAL-TC-0032:oarD5XuQ")
    @ParameterizedTest
    @CsvSource({ "Asia/Ho_Chi_Minh, Asia/Ho_Chi_Minh", "Asia/Saigon, Asia/Ho_Chi_Minh", "UTC, UTC" })
    @Tag("requirement:GENERAL-AC-0008")
    @DisplayName("stores the current name")
    void shouldStoreCurrentNameWhenTimeZoneIsChosen(String name, String stored) {
        // Arrange
        UUID id = UUID.randomUUID();
        // Act
        this.service.set(id, name);
        // Assert
        verify(this.timeZones).save(id, stored);
    }

    /// Verifies that unsupported names are rejected.
    /// Given: a technical or an unknown name.
    /// Expect: the choice is rejected and the stored time zone stays.
    @Tag("testcase:GENERAL-TC-0031:uQH-ZZlQ")
    @ParameterizedTest
    @ValueSource(strings = { "Etc/GMT+7", "Mars/Olympus", "asia/ho_chi_minh" })
    @Tag("requirement:GENERAL-AC-0008")
    @DisplayName("rejects an unsupported time zone")
    void shouldRejectUnsupportedTimeZone(String name) {
        // Arrange
        UUID id = UUID.randomUUID();
        // Act + Assert
        assertThatThrownBy(() -> this.service.set(id, name)).isInstanceOf(UserException.class);
        verify(this.timeZones, never()).save(any(), any());
    }

    /// Verifies a stored time zone that was renamed after the choice.
    /// Given: a stored name that is now a former name.
    /// Expect: the place is reported under its current name with its rules, without changing what is stored.
    @Tag("testcase:GENERAL-TC-0040:bYHteBzv")
    @Test
    @Tag("requirement:GENERAL-FR-0004")
    @DisplayName("reports a renamed time zone under its current name")
    void shouldReportCurrentNameWhenStoredTimeZoneWasRenamed() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.timeZones.find(id)).thenReturn(Optional.of("Asia/Saigon"));
        // Act
        UserTimeZone timeZone = this.service.find(id);
        // Assert
        assertThat(timeZone.chosen()).isEqualTo("Asia/Ho_Chi_Minh");
        assertThat(timeZone.rules().name()).isEqualTo("Asia/Ho_Chi_Minh");
        verify(this.timeZones, never()).save(any(), any());
    }

    /// Verifies a stored time zone that a later release no longer supports.
    /// Given: a stored name that is not in the catalog.
    /// Expect: the name is still reported and the rules of UTC apply, without changing what is stored.
    @Tag("testcase:GENERAL-TC-0038:d9IM0Wz3")
    @Test
    @Tag("requirement:GENERAL-FR-0004")
    @DisplayName("keeps a time zone that is no longer supported and applies UTC")
    void shouldApplyUtcWhenStoredTimeZoneIsNoLongerSupported() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.timeZones.find(id)).thenReturn(Optional.of("Europe/Atlantis"));
        // Act
        UserTimeZone timeZone = this.service.find(id);
        // Assert
        assertThat(timeZone.chosen()).isEqualTo("Europe/Atlantis");
        assertThat(timeZone.rules().name()).isEqualTo("UTC");
        verify(this.timeZones, never()).save(any(), any());
    }
}
