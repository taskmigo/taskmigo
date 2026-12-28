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
}
