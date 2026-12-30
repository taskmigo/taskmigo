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
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("feature/general")
@Tag("feature/people")
class DefaultUserLanguageServiceUnitTest {

    private final UserLanguageRepository languages = mock(UserLanguageRepository.class);
    private final DefaultUserLanguageService service = new DefaultUserLanguageService(this.languages);

    /// Verifies that a User with no stored setting follows the sign-in provider.
    /// Given: no stored language for the User.
    /// Expect: the setting is `provider`.
    @Test
    @Tag("requirement:GENERAL-AC-0002")
    @DisplayName("defaults to following the sign-in provider")
    void shouldFollowProviderWhenNothingIsStored() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.languages.find(id)).thenReturn(Optional.empty());
        // Act
        String language = this.service.find(id);
        // Assert
        assertThat(language).isEqualTo("provider");
    }

    /// Verifies that supported settings are stored.
    /// Given: a supported language or the provider setting.
    /// Expect: the repository stores the value.
    @ParameterizedTest
    @ValueSource(strings = { "provider", "en", "vi", "ja" })
    @Tag("requirement:GENERAL-AC-0003")
    @DisplayName("stores every supported setting")
    void shouldStoreSupportedSetting(String value) {
        // Arrange
        UUID id = UUID.randomUUID();
        // Act
        this.service.set(id, value);
        // Assert
        verify(this.languages).save(id, value);
    }

    /// Verifies that unsupported settings are rejected.
    /// Given: a language the product does not offer.
    /// Expect: the setting is rejected and nothing is stored.
    @Test
    @Tag("requirement:GENERAL-FR-0002")
    @DisplayName("rejects an unsupported language")
    void shouldRejectUnsupportedLanguage() {
        // Arrange
        UUID id = UUID.randomUUID();
        // Act + Assert
        assertThatThrownBy(() -> this.service.set(id, "fr")).isInstanceOf(IllegalArgumentException.class);
        verify(this.languages, never()).save(id, "fr");
    }
}
