package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.taskmigo.identity.user.application.api.UserDisplay;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class DefaultUserDisplayServiceTest {

    private final UserDisplayRepository displays = mock(UserDisplayRepository.class);
    private final DefaultUserDisplayService service = new DefaultUserDisplayService(this.displays);

    /// Verifies that a User with no stored preferences gets the defaults.
    /// Given: no stored display preferences for the User.
    /// Expect: the Indigo theme color and the Container page width.
    @Test
    @Tag("requirement:GENERAL-FR-0003")
    @DisplayName("defaults to Indigo and Container")
    void shouldUseDefaultsWhenNothingIsStored() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.displays.find(id)).thenReturn(Optional.empty());
        // Act
        UserDisplay display = this.service.find(id);
        // Assert
        assertThat(display).isEqualTo(new UserDisplay("indigo", "container"));
    }

    /// Verifies that stored preferences are returned as stored.
    /// Given: stored Blue and Fluid preferences.
    /// Expect: the same values are returned.
    @Test
    @Tag("requirement:GENERAL-AC-0005")
    @DisplayName("returns the stored preferences")
    void shouldReturnStoredPreferences() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.displays.find(id)).thenReturn(Optional.of(new UserDisplay("blue", "fluid")));
        // Act
        UserDisplay display = this.service.find(id);
        // Assert
        assertThat(display).isEqualTo(new UserDisplay("blue", "fluid"));
    }

    /// Verifies that every offered combination is stored.
    /// Given: an offered theme color and page width.
    /// Expect: the repository stores the pair.
    @ParameterizedTest
    @CsvSource({ "indigo,container", "indigo,fluid", "blue,container", "blue,fluid" })
    @Tag("requirement:GENERAL-AC-0005")
    @DisplayName("stores every offered combination")
    void shouldStoreOfferedPreferences(String themeColor, String pageWidth) {
        // Arrange
        UUID id = UUID.randomUUID();
        UserDisplay display = new UserDisplay(themeColor, pageWidth);
        // Act
        this.service.set(id, display);
        // Assert
        verify(this.displays).save(id, display);
    }

    /// Verifies that values the product does not offer are rejected.
    /// Given: an unknown theme color or page width.
    /// Expect: the preferences are rejected and nothing is stored.
    @ParameterizedTest
    @CsvSource({ "green,container", "blue,wide" })
    @Tag("requirement:GENERAL-FR-0003")
    @DisplayName("rejects values the product does not offer")
    void shouldRejectUnsupportedValues(String themeColor, String pageWidth) {
        // Arrange
        UUID id = UUID.randomUUID();
        UserDisplay display = new UserDisplay(themeColor, pageWidth);
        // Act + Assert
        assertThatThrownBy(() -> this.service.set(id, display)).isInstanceOf(IllegalArgumentException.class);
        verify(this.displays, never()).save(id, display);
    }
}
