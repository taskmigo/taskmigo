package io.taskmigo.eav.schema.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.LinkedHashMap;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("requirement:TICKET-FIELD-FR-0007")
@Tag("feature/general")
@Tag("feature/ticket-fields")
class LocalizedLabelUnitTest {

    @Tag("testcase:TICKETS-TC-0007:IVtxv440")
    @Test
    @DisplayName("keeps only provided translations and requires nonblank English text")
    void shouldRequireEnglishAndDropBlankTranslations() {
        assertThat(new LocalizedLabel(Map.of("en", "Severity", "vi", "Mức độ", "ja", " ")).values()).isEqualTo(
            Map.of("en", "Severity", "vi", "Mức độ")
        );
        assertThatThrownBy(() -> new LocalizedLabel(Map.of("vi", "Mức độ"))).isInstanceOf(
            IllegalArgumentException.class
        );
        assertThatThrownBy(() -> new LocalizedLabel(Map.of("en", " "))).isInstanceOf(IllegalArgumentException.class);
    }

    @Tag("testcase:TICKETS-TC-0007:IVtxv440")
    @Test
    @DisplayName("rejects unsupported languages and text longer than 200 user-perceived characters")
    void shouldRejectUnsupportedLanguageAndTooLongText() {
        String longest = "\uD83E\uDD23".repeat(LocalizedLabel.MAX_LENGTH);

        assertThat(LocalizedLabel.of(longest).defaultText()).isEqualTo(longest);
        assertThatThrownBy(() -> LocalizedLabel.of(longest + "a")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new LocalizedLabel(Map.of("en", "Severity", "fr", "Gravité"))).isInstanceOf(
            IllegalArgumentException.class
        );
    }

    @Test
    @DisplayName("patches one translation at a time without losing the others")
    void shouldPatchTranslationsIndependently() {
        LocalizedLabel label = new LocalizedLabel(Map.of("en", "Severity", "vi", "Mức độ", "ja", "重大度"));
        Map<String, @Nullable String> changes = new LinkedHashMap<>();
        changes.put("vi", "Độ nghiêm trọng");
        changes.put("ja", null);

        assertThat(label.patch(changes).values()).isEqualTo(Map.of("en", "Severity", "vi", "Độ nghiêm trọng"));
        Map<String, @Nullable String> clearedDefault = new LinkedHashMap<>();
        clearedDefault.put("en", null);
        assertThatThrownBy(() -> label.patch(clearedDefault)).isInstanceOf(IllegalArgumentException.class);
    }

    @Tag("requirement:GENERAL-FR-0006")
    @Tag("testcase:TICKETS-TC-0106:A2OXY0fg")
    @Test
    @DisplayName("measures an entered label after normalization and treats spaces only as no translation")
    void shouldMeasureNormalizedTextWhenLabelIsEntered() {
        // Arrange
        String emoji = "\uD83D\uDC69\u200D\uD83D\uDC69\u200D\uD83D\uDC67".repeat(LocalizedLabel.MAX_LENGTH);
        String doubled = "a".repeat(100) + "  " + "b".repeat(99);
        Map<String, @Nullable String> cleared = new LinkedHashMap<>();
        cleared.put("en", "Severity");
        cleared.put("vi", "\u00a0\t ");
        cleared.put("ja", null);

        // Act + Assert
        assertThat(LocalizedLabel.entered(Map.of("en", "  " + emoji + " ")).defaultText()).isEqualTo(emoji);
        assertThat(LocalizedLabel.entered(Map.of("en", doubled)).defaultText()).hasSize(200);
        assertThat(LocalizedLabel.entered(cleared).values()).isEqualTo(Map.of("en", "Severity"));
        assertThatThrownBy(() -> LocalizedLabel.entered(Map.of("en", doubled + "b"))).isInstanceOf(
            IllegalArgumentException.class
        );
        assertThatThrownBy(() ->
            LocalizedLabel.entered(Map.of("en", "Severity" + " ".repeat(3_993)))
        ).hasMessageContaining("too long");
    }
}
