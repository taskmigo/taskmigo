package io.taskmigo.foundation;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("feature/general")
@Tag("feature/platform")
class HumanNameUnitTest {

    /**
     * Verifies that a name cannot look empty.
     *
     * Given: names of only invisible, blank and combining characters.
     * Expect: each is refused.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "\u115F\u1160\u3164\uFFA0",
            "\u2800 \u200B",
            "\u17B4\u17B5",
            "\uD81B\uDFE4",
            "\uD834\uDD59",
            "\u2063\u2064\uFEFF",
            " \u0301",
            "\u2800\u0301",
            "\u034F\uFE0F\uFE00",
            "\uDB40\uDD00",
            "\u094D\u200D\u200C",
            "\u20DD",
            "\uFFF9\uFFFA\uFFFB",
        }
    )
    @Tag("requirement:GENERAL-FR-0006")
    @DisplayName("refuses a name that shows nothing")
    @Tag("testcase:GENERAL-TC-0085:mM0muPyz")
    void shouldRefuseNameWhenItShowsNothing(String name) {
        // Act + Assert
        assertThat(HumanName.normalize(name)).isEmpty();
    }

    /**
     * Verifies that stray invisible characters are refused.
     *
     * Given: visible names that hold one.
     * Expect: each is refused.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "Ad\u202Emin",
            "Team \u2066A",
            "A\u061CB",
            "Ac\u2060me",
            "Ad\uFE00min",
            "1\uFE00",
            "𗀀\uDB40\uDD00",
            "\uFEFFAcme",
            "株\u3164式",
            "株\uFFA0式",
            "ខ\u17D2ម\u17C2រ\u200Bខ\u17D2ម\u17C2រ",
            "Ac\u034Fme",
            "A\u180EB",
            "A\uDB40\uDC61",
            "🏴\uDB40\uDC75\uDB40\uDC73\uDB40\uDC63\uDB40\uDC61\uDB40\uDC7F",
            "🚀\u200D",
            "क\u094D\u200D\u200D",
            "ا\u200Cر",
            "A\u180B",
            "\u1810\u180f",
            "A\uFFFF",
            "A\u2028B",
            "A\u0085B",
            "A\u007FB",
        }
    )
    @Tag("requirement:GENERAL-FR-0006")
    @DisplayName("refuses a hidden character inside a visible name")
    @Tag("testcase:GENERAL-TC-0086:YGAGzkqD")
    void shouldRefuseNameWhenItHoldsHiddenCharacter(String name) {
        // Act + Assert
        assertThat(HumanName.normalize(name)).isEmpty();
    }

    /**
     * Verifies that invisible characters which change the writing are kept.
     *
     * Given: names of several scripts that hold one.
     * Expect: each keeps every code point.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "র\u200D\u09CDয\u09BEব",
            "ශ\u0DCA\u200Dර\u0DD3",
            "ಕ\u0CCD\u200Cಷ",
            "ه\u200D.",
            "\u200Dب",
            "می\u200Cروم",
            "ᠮᠣᠩᠭᠣᠯ\u180Eᠠ",
            "ᠠ\u180B",
            "a\u034F\u0301",
            "𓀀\uD80D\uDC30𓀁",
            "∩\uFE00",
            "葛\uDB40\uDD00",
            "ស\u200C\u17CA\u17B8",
            "ប\u200C\u17C9\u17B8",
            "ប\u200D\u17CA",
        }
    )
    @Tag("requirement:GENERAL-FR-0006")
    @DisplayName("keeps an invisible character that changes the writing")
    @Tag("testcase:GENERAL-TC-0087:nLCqOof3")
    void shouldKeepNameWhenInvisibleCharacterIsNeeded(String name) {
        // Act + Assert
        assertThat(HumanName.normalize(name)).contains(name);
    }

    /**
     * Verifies the one normalized form.
     *
     * Given: entries with tabs, edge breaks, unusual spaces, jamo and singletons.
     * Expect: each becomes the same stored form, which stays when entered again.
     */
    @ParameterizedTest
    @MethodSource("entries")
    @Tag("requirement:GENERAL-FR-0006")
    @DisplayName("normalizes spaces and composition")
    @Tag("testcase:GENERAL-TC-0088:wkjSZiXE")
    void shouldNormalizeNameWhenItIsEnteredOtherwise(String entered, String stored) {
        // Act + Assert
        assertThat(HumanName.normalize(entered)).contains(stored);
        assertThat(HumanName.normalize(stored)).contains(stored);
    }

    /**
     * Verifies that a sign drawn around digits is not a name by itself.
     *
     * Given: the Arabic end of ayah, alone and before digits.
     * Expect: refused alone, kept before digits.
     */
    @Test
    @Tag("requirement:GENERAL-FR-0006")
    @DisplayName("needs digits beside a sign drawn around them")
    @Tag("testcase:GENERAL-TC-0090:SfqLG_wN")
    void shouldNeedDigitsWhenSignIsDrawnAroundThem() {
        // Act + Assert
        assertThat(HumanName.normalize("\u06dd")).isEmpty();
        assertThat(HumanName.normalize("\u06dd\u0661")).contains("\u06dd\u0661");
    }

    /**
     * Verifies that the fourth Mongolian selector writes real words.
     *
     * Given: U+180F after a Mongolian letter.
     * Expect: accepted with the selector.
     */
    @Test
    @Tag("requirement:GENERAL-FR-0006")
    @DisplayName("keeps the fourth Mongolian selector after a letter")
    @Tag("testcase:GENERAL-TC-0084:Wml0zabI")
    void shouldKeepSelectorWhenItFollowsMongolianLetter() {
        // Act + Assert
        assertThat(HumanName.normalize("\u1820\u180f")).contains("\u1820\u180f");
    }

    private static String[][] entries() {
        return new String[][] {
            { "A\tB", "A B" },
            { "A\t\u3000\u3000B", "A B" },
            { "\tA\t", "A" },
            { "\r\n\u00A0A\u00A0\n", "A" },
            { "한글", "한글" },
            { "Å", "Å" },
        };
    }

    /**
     * Verifies that real words are accepted.
     *
     * Given: words of many writing systems, also mixed.
     * Expect: each keeps every code point.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "م\u064Fح\u064Eم\u064E\u0651د\u064C",
            "ש\u05B8\u05C1לו\u05B9ם",
            "བས\u0F92\u0FB2\u0F74བས",
            "မ\u103Cန\u103Aမ\u102C",
            "ខ\u17D2ម\u17C2រ",
            "தம\u0BBFழ\u0BCD త\u0C46ల\u0C41గ\u0C41 മലയ\u0D3Eള\u0D02",
            "አማርኛ",
            "ภาษาไทย ລາວ",
            "ߒߞߏ 𞤀𞤣𞤤𞤢𞤥",
            "فريق Alpha 2026",
        }
    )
    @Tag("requirement:GENERAL-FR-0006")
    @DisplayName("keeps words of many languages")
    @Tag("testcase:GENERAL-TC-0089:HsxyWfZN")
    void shouldKeepNameWhenItIsRealWord(String name) {
        // Act + Assert
        assertThat(HumanName.normalize(name)).contains(name);
    }
}
