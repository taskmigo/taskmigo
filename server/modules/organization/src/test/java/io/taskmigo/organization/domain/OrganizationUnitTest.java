package io.taskmigo.organization.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("feature/general")
@Tag("feature/organizations")
@Tag("feature/people")
class OrganizationUnitTest {

    /**
     * Verifies that a name is trimmed and may use every one of its 200 characters.
     *
     * Given: a name of 200 emoji, between spaces.
     * Expect: the name is kept without the spaces.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:GENERAL-FR-0001")
    @DisplayName("trims a name of 200 visible characters")
    @Tag("testcase:WORKSPACE-TC-0111:BO-NoCkC")
    void shouldTrimNameWhenItHasTheLongestLength() {
        // Arrange
        String longest = "\uD83D\uDE80".repeat(200);

        // Act
        Organization organization = organization(" \t\n" + longest + "\r\n ");

        // Assert
        assertThat(organization.name()).isEqualTo(longest);
    }

    /**
     * Verifies that a missing name is refused for a new Organization and for a rename.
     *
     * Given: no name, an empty name, and names of spaces only.
     * Expect: both are refused because of the name.
     */
    @ParameterizedTest
    @NullSource
    @ValueSource(strings = { "", "  ", "\t\n" })
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses a blank name")
    @Tag("testcase:WORKSPACE-TC-0111:BO-NoCkC")
    void shouldRefuseNameWhenItIsBlank(@Nullable String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThatThrownBy(() -> organization(name)).satisfies(OrganizationUnitTest::isInvalidName);
        assertThatThrownBy(() -> organization.rename(name)).satisfies(OrganizationUnitTest::isInvalidName);
    }

    /**
     * Verifies that spaces that do not break a line and U+0000 are refused like other blank names.
     *
     * Given: names of non-breaking spaces only, and a name that holds U+0000.
     * Expect: both are refused because of the name, and non-breaking spaces around a name are trimmed.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:GENERAL-FR-0001")
    @DisplayName("[#721] refuses a name of non-breaking spaces or with U+0000")
    @Tag("testcase:WORKSPACE-TC-0186:wdxS3ior")
    void shouldRefuseNameWhenItIsOnlyNonBreakingSpaces() {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        for (String name : new String[] { "\u00a0\u00a0", "\u202f\ufeff", "Ac\u0000me" }) {
            assertThatThrownBy(() -> organization(name)).satisfies(OrganizationUnitTest::isInvalidName);
            assertThatThrownBy(() -> organization.rename(name)).satisfies(OrganizationUnitTest::isInvalidName);
        }
        assertThat(organization.rename("\u00a0Group\u00a0").name()).isEqualTo("Group");
    }

    /**
     * Verifies that a name cannot look empty while it holds something.
     *
     * Given: names made only of spaces and characters that take no visible place.
     * Expect: each is refused because of the name, on creation and on renaming.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "\u200B",
            "\u200D\u200C",
            "\u2060\u00AD\u200F",
            "\u0001",
            "\uFE0F",
            "\uDB40\uDC41\uDB40\uDC7F",
            "\u3164",
            "\u2800\u2800",
            " \t\n\u200B \u200B",
        }
    )
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses a name that would appear empty")
    @Tag("testcase:WORKSPACE-TC-0191:2Lt3EhM4")
    void shouldRefuseNameWhenItWouldAppearEmpty(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThatThrownBy(() -> organization(name)).satisfies(OrganizationUnitTest::isInvalidName);
        assertThatThrownBy(() -> organization.rename(name)).satisfies(OrganizationUnitTest::isInvalidName);
    }

    /**
     * Verifies that broken text is not stored.
     *
     * Given: names with a surrogate that has no partner.
     * Expect: each is refused because of the name.
     */
    @ParameterizedTest
    @ValueSource(strings = { "A\uD800B", "Acme\uDC00", "\uDC00\uD800" })
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses a name with an unpaired surrogate")
    @Tag("testcase:WORKSPACE-TC-0194:svTFcBcA")
    void shouldRefuseNameWhenSurrogateIsUnpaired(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThatThrownBy(() -> organization(name)).satisfies(OrganizationUnitTest::isInvalidName);
        assertThatThrownBy(() -> organization.rename(name)).satisfies(OrganizationUnitTest::isInvalidName);
    }

    /**
     * Verifies that joiners which a script needs are kept.
     *
     * Given: names with a joiner after a virama, or a non-joiner between letters that join.
     * Expect: creation and renaming store each exactly as entered.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "\u0D28\u0D4D\u200D",
            "\u0DC1\u0DCA\u200D\u0DBB\u0DD3",
            "\u0915\u094D\u200C\u0937",
            "\u0645\u06CC\u200C\u0631\u0648\u0645",
            "\u0645\u06CC\u064E\u200C\u0631\u0648\u0645",
        }
    )
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:GENERAL-FR-0001")
    @DisplayName("keeps a joiner that a script needs")
    @Tag("testcase:WORKSPACE-TC-0193:78xuz1lC")
    void shouldKeepJoinerWhenScriptNeedsIt(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(name).name()).isEqualTo(name);
        assertThat(organization.rename(name).name()).isEqualTo(name);
    }

    /**
     * Verifies that the normalized name is the one stored.
     *
     * Given: names with other or repeated spaces, and with separate accent marks.
     * Expect: creation and renaming store one ordinary space and composed characters.
     */
    @ParameterizedTest
    @CsvSource({
        "A\u00A0B, A B",
        "A\u3000B, A B",
        "A   B, A B",
        "A\u00A0\u2003B, A B",
        "\u00A0A B\u00A0, A B",
        "Vie\u0323\u0302t, Vi\u1EC7t",
    })
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("stores the normalized name")
    @Tag("testcase:WORKSPACE-TC-0195:KyAwDtr3")
    void shouldStoreNormalizedNameWhenItIsEnteredOtherwise(String entered, String stored) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(entered).name()).isEqualTo(stored);
        assertThat(organization.rename(entered).name()).isEqualTo(stored);
    }

    /**
     * Verifies that normalization leaves these spellings alone.
     *
     * Given: Thai, lone Korean letters, full-width, circled and half-width characters.
     * Expect: creation and renaming store each exactly as entered.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "\u0E19\u0E49\u0E33",
            "\u314B\u314B",
            "\u3131\u3134\u3137",
            "\uFF21\uFF22\uFF23",
            "Team \u2460",
            "\uFF76\uFF80\uFF76\uFF85",
        }
    )
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("keeps spellings that form C leaves alone")
    @Tag("testcase:WORKSPACE-TC-0195:KyAwDtr3")
    void shouldKeepSpellingWhenFormCLeavesIt(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(name).name()).isEqualTo(name);
        assertThat(organization.rename(name).name()).isEqualTo(name);
    }

    /**
     * Verifies that disallowed characters are refused also beside visible ones.
     *
     * Given: names with invisible, control, private-use, unassigned or misplaced characters.
     * Expect: each is refused because of the name.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "ไทย\u200Bภาษา",
            "Ac\u00ADme",
            "Acme\u200F Group",
            "\u200BAB\u200B",
            "A\nB",
            "A\u0001B",
            "A\u3164",
            "A\uE000",
            "A\u0378",
            "A\u200DB",
            "A\u200CB",
            "ക\u0D4Dക\u200D",
        }
    )
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses a disallowed character beside visible ones")
    @Tag("testcase:WORKSPACE-TC-0196:KQft_1T9")
    void shouldRefuseNameWhenItHoldsDisallowedCharacter(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThatThrownBy(() -> organization(name)).satisfies(OrganizationUnitTest::isInvalidName);
        assertThatThrownBy(() -> organization.rename(name)).satisfies(OrganizationUnitTest::isInvalidName);
    }

    /**
     * Verifies that punctuation of any language is accepted.
     *
     * Given: marks and signs of several languages out of their usual context.
     * Expect: each is stored as entered.
     */
    @ParameterizedTest
    @ValueSource(strings = { "Team · Alpha", "͵a", "a׳", "A・B", "مـم" })
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("accepts punctuation and signs wherever they stand")
    @Tag("testcase:WORKSPACE-TC-0197:UNXgZkRf")
    void shouldKeepNameWhenItHoldsPunctuation(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(name).name()).isEqualTo(name);
        assertThat(organization.rename(name).name()).isEqualTo(name);
    }

    /**
     * Verifies that digits stay as entered.
     *
     * Given: names that mix digit systems.
     * Expect: each is stored as entered.
     */
    @ParameterizedTest
    @ValueSource(strings = { "1١", "١۲", "๑१১", "１١", "၁𞥑", "²②Ⅲ" })
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("keeps digits of several writing systems")
    @Tag("testcase:WORKSPACE-TC-0198:WqitLXTs")
    void shouldKeepNameWhenItMixesDigits(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(name).name()).isEqualTo(name);
        assertThat(organization.rename(name).name()).isEqualTo(name);
    }

    /**
     * Verifies that the marks of real words are accepted.
     *
     * Given: Vietnamese, Thai and Hindi words, and a letter with four marks.
     * Expect: each is stored as entered.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "Ti\u1EBFng Vi\u1EC7t",
            "\u0E17\u0E35\u0E48\u0E19\u0E49\u0E33",
            "\u0939\u093F\u0928\u094D\u0926\u0940",
            "x\u0300\u0301\u0302\u0303",
        }
    )
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("accepts combining marks")
    @Tag("testcase:WORKSPACE-TC-0199:_xEDNqB1")
    void shouldAcceptNameByMarks(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(name).name()).isEqualTo(name);
        assertThat(organization.rename(name).name()).isEqualTo(name);
    }

    /**
     * Verifies that stray, repeated and stacked marks are refused.
     *
     * Given: a mark without a letter, the same mark twice and five marks.
     * Expect: each is refused because of the name.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "x\u0300\u0301\u0302\u0303\u0304",
            "\u1EBF\u0300\u0303\u0304",
            "x\u0301\u0301",
            "\u00E9\u0301",
            "\u0301",
            "\u0301A",
            "a\u20DD\u20DD",
            "a\u20DD\u20DE\u20DF\u20E0\u20E2",
        }
    )
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses combining marks")
    @Tag("testcase:WORKSPACE-TC-0199:_xEDNqB1")
    void shouldRefuseNameByMarks(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThatThrownBy(() -> organization(name)).satisfies(OrganizationUnitTest::isInvalidName);
        assertThatThrownBy(() -> organization.rename(name)).satisfies(OrganizationUnitTest::isInvalidName);
    }

    /**
     * Verifies that emoji sequences are accepted.
     *
     * Given: selected, joined and tagged emoji.
     * Expect: each is stored as entered.
     */
    @ParameterizedTest
    @ValueSource(
        strings = {
            "❤\uFE0F",
            "Acme ©\uFE0F",
            "1\uFE0F\u20E3",
            "👩\u200D👩\u200D👧",
            "🏳\uFE0F\u200D🌈",
            "👩🏽\u200D💻",
            "🏴\uDB40\uDC67\uDB40\uDC62\uDB40\uDC65\uDB40\uDC6E\uDB40\uDC67\uDB40\uDC7F",
            "🏴\uDB40\uDC67\uDB40\uDC62\uDB40\uDC73\uDB40\uDC63\uDB40\uDC74\uDB40\uDC7F",
            "🏴\uDB40\uDC67\uDB40\uDC62\uDB40\uDC77\uDB40\uDC6C\uDB40\uDC73\uDB40\uDC7F",
            "🇻🇳 👍🏽",
        }
    )
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:GENERAL-FR-0001")
    @DisplayName("keeps emoji sequences")
    @Tag("testcase:WORKSPACE-TC-0200:yS4Rn-4C")
    void shouldKeepNameWhenItHoldsEmoji(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(name).name()).isEqualTo(name);
        assertThat(organization.rename(name).name()).isEqualTo(name);
    }

    /**
     * Verifies that mixed scripts, punctuation and a blank beside letters are accepted.
     *
     * Given: such names.
     * Expect: each is stored as entered.
     */
    @ParameterizedTest
    @ValueSource(strings = { "Alpha Мир", "Team Ω", "Acme 東京 مرحبا ไทย", "(A) & B €", "Аcme", "ｉ İ ß ﬁ" })
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("keeps a name that mixes scripts")
    @Tag("testcase:WORKSPACE-TC-0201:w8ZSlTSb")
    void shouldKeepNameWhenItMixesScripts(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(name).name()).isEqualTo(name);
        assertThat(organization.rename(name).name()).isEqualTo(name);
    }

    /**
     * Verifies that characters new in Unicode 17.0 are accepted.
     *
     * Given: a Sidetic letter, the riyal sign, a CJK Extension J ideograph and a new emoji.
     * Expect: each is stored as entered.
     */
    @ParameterizedTest
    @ValueSource(strings = { "\uD802\uDD40", "\u20C1", "\uD888\uDFB0", "\uD83E\uDEEA" })
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:GENERAL-FR-0001")
    @DisplayName("keeps characters new in Unicode 17")
    @Tag("testcase:WORKSPACE-TC-0202:9heq3p0s")
    void shouldKeepNameWhenCharacterIsNew(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(name).name()).isEqualTo(name);
        assertThat(organization.rename(name).name()).isEqualTo(name);
    }

    /**
     * Verifies the bound on the raw entry.
     *
     * Given: entries of 4,000 and 4,001 code units that hold mostly spaces.
     * Expect: only the first is accepted; the others are too long.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses an entry of more than 4,000 code units")
    @Tag("testcase:WORKSPACE-TC-0203:I3ZTJDOy")
    void shouldRefuseEntryWhenItExceedsTheRawBound() {
        // Arrange
        String longest = "A" + " ".repeat(3_998) + "B";

        // Act + Assert
        assertThat(organization(longest).name()).isEqualTo("A B");
        for (String entry : new String[] { "A " + longest.substring(1), "A" + " ".repeat(4_000) }) {
            assertThatThrownBy(() -> organization(entry)).hasMessageContaining("at most 200");
        }
    }

    /**
     * Verifies that the limit applies to the normalized name.
     *
     * Given: names of 200 and 201 normalized characters entered with extra spaces.
     * Expect: only those of 200 are accepted.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:GENERAL-FR-0001")
    @DisplayName("counts the normalized name against the limit")
    @Tag("testcase:WORKSPACE-TC-0206:tWeY1r6F")
    void shouldCountNormalizedNameWhenEntryHasExtraSpaces() {
        // Arrange
        String accepted = "a".repeat(100) + "  " + "b".repeat(99);
        String longest = "a".repeat(200);

        // Act + Assert
        assertThat(organization(accepted).name()).hasSize(200);
        assertThat(organization("  " + longest + "  ").name()).isEqualTo(longest);
        assertThatThrownBy(() -> organization(accepted + "b")).satisfies(OrganizationUnitTest::isInvalidName);
    }

    /**
     * Verifies the English names that people type or paste.
     *
     * Given: English names with their own punctuation, spellings and spaces.
     * Expect: creation and renaming store each, changing only spaces and the way accents are written.
     */
    @ParameterizedTest
    @MethodSource("englishNames")
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("accepts English names")
    @Tag("testcase:WORKSPACE-TC-0207:1M07g_Uk")
    void shouldAcceptEnglishNameWhenItIsTypedNormally(String entered, String stored) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(entered).name()).isEqualTo(stored);
        assertThat(organization.rename(entered).name()).isEqualTo(stored);
    }

    private static String[][] englishNames() {
        return new String[][] {
            { "O'Brien & Sons, Inc.", "O'Brien & Sons, Inc." },
            { "O’Brien – R&D — (EMEA) #2", "O’Brien – R&D — (EMEA) #2" },
            { "Acme® Labs™ © 2026", "Acme® Labs™ © 2026" },
            { "ACME/IT: Q&A? 100% + 1!", "ACME/IT: Q&A? 100% + 1!" },
            { "Acme\u00A0Research  and Development", "Acme Research and Development" },
            { "\tAcme Sales\n", "Acme Sales" },
        };
    }

    /**
     * Verifies that English names with characters that cannot be used are refused.
     *
     * Given: English names with hidden characters, selectors or repeated marks.
     * Expect: each is refused because of the name.
     */
    @ParameterizedTest
    @ValueSource(strings = { "Acme\u200BSales", "Ac\u00ADme" })
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses English names that hold unusable characters")
    @Tag("testcase:WORKSPACE-TC-0208:_uYG-eTy")
    void shouldRefuseEnglishNameWhenItHoldsUnusableCharacter(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThatThrownBy(() -> organization(name)).satisfies(OrganizationUnitTest::isInvalidName);
        assertThatThrownBy(() -> organization.rename(name)).satisfies(OrganizationUnitTest::isInvalidName);
    }

    /**
     * Verifies the Japanese names that people type or paste.
     *
     * Given: Japanese names with their own punctuation, spellings and spaces.
     * Expect: creation and renaming store each, changing only spaces and the way accents are written.
     */
    @ParameterizedTest
    @MethodSource("japaneseNames")
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("accepts Japanese names")
    @Tag("testcase:WORKSPACE-TC-0209:IuKZ9S1a")
    void shouldAcceptJapaneseNameWhenItIsTypedNormally(String entered, String stored) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(entered).name()).isEqualTo(stored);
        assertThat(organization.rename(entered).name()).isEqualTo(stored);
    }

    private static String[][] japaneseNames() {
        return new String[][] {
            { "株式会社タスクミーゴ", "株式会社タスクミーゴ" },
            { "㈱山田商店", "㈱山田商店" },
            { "髙﨑工業", "髙﨑工業" },
            { "開発・運用チーム", "開発・運用チーム" },
            { "「新規」【東京】（本社）〜～", "「新規」【東京】（本社）〜～" },
            { "ｶﾞｲﾄﾞ･ﾁｰﾑ", "ｶﾞｲﾄﾞ･ﾁｰﾑ" },
            { "第１営業部２課", "第１営業部２課" },
            { "第１営業部2課", "第１営業部2課" },
            { "佐々木\u3000開発部", "佐々木 開発部" },
            { "カ\u3099イト\u3099", "ガイド" },
        };
    }

    /**
     * Verifies the Vietnamese names that people type or paste.
     *
     * Given: Vietnamese names with their own punctuation, spellings and spaces.
     * Expect: creation and renaming store each, changing only spaces and the way accents are written.
     */
    @ParameterizedTest
    @MethodSource("vietnameseNames")
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("accepts Vietnamese names")
    @Tag("testcase:WORKSPACE-TC-0211:owpRAbWh")
    void shouldAcceptVietnameseNameWhenItIsTypedNormally(String entered, String stored) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(entered).name()).isEqualTo(stored);
        assertThat(organization.rename(entered).name()).isEqualTo(stored);
    }

    private static String[][] vietnameseNames() {
        return new String[][] {
            { "Công ty TNHH Một Thành Viên Đông Á", "Công ty TNHH Một Thành Viên Đông Á" },
            { "TP. Hồ Chí Minh – Chi nhánh số 2", "TP. Hồ Chí Minh – Chi nhánh số 2" },
            { "Nhóm Hoà / Hòa", "Nhóm Hoà / Hòa" },
            { "Quỹ 1.000₫", "Quỹ 1.000₫" },
            { "Phòng Kê\u0301 toán", "Phòng Kế toán" },
            { "Phòng\u00A0Kỹ  thuật", "Phòng Kỹ thuật" },
        };
    }

    /**
     * Verifies that Vietnamese names with characters that cannot be used are refused.
     *
     * Given: Vietnamese names with hidden characters, selectors or repeated marks.
     * Expect: each is refused because of the name.
     */
    @ParameterizedTest
    @ValueSource(strings = { "Phòng\u200BKỹ thuật", "Hạ\u0323" })
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses Vietnamese names that hold unusable characters")
    @Tag("testcase:WORKSPACE-TC-0212:NFzlD2Cm")
    void shouldRefuseVietnameseNameWhenItHoldsUnusableCharacter(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThatThrownBy(() -> organization(name)).satisfies(OrganizationUnitTest::isInvalidName);
        assertThatThrownBy(() -> organization.rename(name)).satisfies(OrganizationUnitTest::isInvalidName);
    }

    /**
     * Verifies that Japanese names keep their dots, selectors and emoji.
     *
     * Given: names with a middle dot, a kanji variant and an emoji sign.
     * Expect: each is stored as entered.
     */
    @ParameterizedTest
    @ValueSource(strings = { "A・B", "葛\uDB40\uDD00飾区", "チーム❤\uFE0F" })
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:GENERAL-FR-0006")
    @DisplayName("accepts Japanese names with dots and selectors")
    @Tag("testcase:WORKSPACE-TC-0210:prVEr5aS")
    void shouldKeepJapaneseNameWhenItHoldsDotOrSelector(String name) {
        // Arrange
        Organization organization = organization("Acme");

        // Act + Assert
        assertThat(organization(name).name()).isEqualTo(name);
        assertThat(organization.rename(name).name()).isEqualTo(name);
    }

    /**
     * Verifies the upper limit of a name.
     *
     * Given: a name of 201 characters.
     * Expect: it is refused because of the name.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses a name of 201 characters")
    @Tag("testcase:WORKSPACE-TC-0111:BO-NoCkC")
    void shouldRefuseNameWhenItIsTooLong() {
        // Arrange
        String tooLong = "ế".repeat(201);

        // Act + Assert
        assertThatThrownBy(() -> organization(tooLong)).satisfies(OrganizationUnitTest::isInvalidName);
    }

    private static Organization organization(@Nullable String name) {
        return Organization.create(
            UUID.randomUUID(),
            OrganizationKey.of("acme"),
            name,
            null,
            Instant.parse("2026-01-01T00:00:00Z")
        );
    }

    private static void isInvalidName(Throwable failure) {
        assertThat(failure).isInstanceOfSatisfying(OrganizationRuleViolation.class, violation ->
            assertThat(violation.reason()).isEqualTo(OrganizationRuleViolation.Reason.INVALID_NAME)
        );
    }
}
