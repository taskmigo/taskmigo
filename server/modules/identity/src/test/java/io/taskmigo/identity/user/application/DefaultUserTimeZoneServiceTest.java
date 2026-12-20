package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class DefaultUserTimeZoneServiceTest {

    private final UserTimeZoneRepository timeZones = mock(UserTimeZoneRepository.class);
    private final DefaultUserTimeZoneService service = new DefaultUserTimeZoneService(this.timeZones);

    /// Verifies that a User with no stored setting defaults to UTC.
    /// Given: no stored time zone for the User.
    /// Expect: the setting is `UTC`.
    @Test
    @DisplayName("defaults to UTC")
    void shouldDefaultToUtcWhenNothingIsStored() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.timeZones.find(id)).thenReturn(Optional.empty());
        // Act
        String timeZone = this.service.find(id);
        // Assert
        assertThat(timeZone).isEqualTo("UTC");
    }

    /// Verifies that supported settings are stored.
    /// Given: a supported named time zone.
    /// Expect: the repository stores the value.
    @ParameterizedTest
    @ValueSource(strings = { "UTC", "Asia/Ho_Chi_Minh", "America/New_York", "Asia/Kathmandu" })
    @DisplayName("stores every supported setting")
    void shouldStoreSupportedSetting(String value) {
        // Arrange
        UUID id = UUID.randomUUID();
        // Act
        this.service.set(id, value);
        // Assert
        verify(this.timeZones).save(id, value);
    }

    /// Verifies that unsupported settings are rejected.
    /// Given: a time zone the product does not offer.
    /// Expect: the setting is rejected and nothing is stored.
    @Test
    @DisplayName("rejects an unsupported time zone")
    void shouldRejectUnsupportedTimeZone() {
        // Arrange
        UUID id = UUID.randomUUID();
        // Act + Assert
        assertThatThrownBy(() -> this.service.set(id, "+07:00")).isInstanceOf(IllegalArgumentException.class);
        verify(this.timeZones, never()).save(id, "+07:00");
    }
}
