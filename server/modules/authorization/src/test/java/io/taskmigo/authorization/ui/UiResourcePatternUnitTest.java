package io.taskmigo.authorization.ui;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("feature/access")
@Tag("feature/ticket-fields")
class UiResourcePatternUnitTest {

    /// Given: targets with no wildcard, with one in the middle and with one at the end.
    /// Expect: the middle one stands for exactly one part, the last one for every following part, and the case of a
    /// Field key matters.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @Tag("requirement:AUTHORIZATION-FR-0022")
    @Tag("testcase:ACCESS-TC-0179:5h-zZubR")
    @DisplayName("matches parts and wildcards of a UI target")
    void shouldMatchPartsAndWildcards() {
        assertThat(matches("tickets.page", "tickets.page")).isTrue();
        assertThat(matches("tickets.page", "tickets.page.actions")).isFalse();
        assertThat(matches("tickets.*", "tickets.detail.actions.edit")).isTrue();
        assertThat(matches("tickets.*", "tickets")).isFalse();
        assertThat(matches("tickets.*.custom-fields.salary", "tickets.filter.custom-fields.salary")).isTrue();
        assertThat(matches("tickets.*.custom-fields.salary", "tickets.a.b.custom-fields.salary")).isFalse();
        assertThat(matches("tickets.detail.custom-fields.Salary", "tickets.detail.custom-fields.salary")).isFalse();
        assertThat(
            matches("tickets.detail.custom-fields.pay_grade", "tickets.detail.custom-fields.pay_grade")
        ).isTrue();
        assertThat(matches("*", "people.page")).isTrue();
    }

    @ParameterizedTest
    @ValueSource(
        strings = {
            "",
            "tickets",
            "Tickets.page",
            "tickets.det*",
            "tickets..page",
            ".tickets.page",
            "tickets.page.",
            "tickets.pa ge",
            "tickets.page.Actions.edit",
            "tickets._page",
        }
    )
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("refuses a target that is no pattern of part names")
    void shouldRefuseMalformedTargets(String target) {
        assertThatThrownBy(() -> UiResourcePattern.parse(target)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("refuses a target that is longer than 255 characters")
    void shouldRefuseLongTarget() {
        String target = "tickets." + "a".repeat(248);

        assertThatThrownBy(() -> UiResourcePattern.parse(target)).isInstanceOf(IllegalArgumentException.class);
    }

    /// Given: pairs of targets. Delegation compares them to tell what a change gives.
    /// Expect: one includes another only when it matches everything the other matches, and two overlap when some part
    /// matches both.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("tells which targets include or overlap each other")
    void shouldCompareTargets() {
        assertThat(includes("*", "tickets.page")).isTrue();
        assertThat(includes("tickets.*", "tickets.detail.*")).isTrue();
        assertThat(includes("tickets.*", "tickets.*.custom-fields.salary")).isTrue();
        assertThat(includes("tickets.*.page", "tickets.detail.page")).isTrue();
        assertThat(includes("tickets.*.page", "tickets.*")).isFalse();
        assertThat(includes("tickets.detail.page", "tickets.*.page")).isFalse();
        assertThat(includes("tickets.*", "*")).isFalse();
        assertThat(includes("tickets.*", "people.page")).isFalse();

        assertThat(overlaps("tickets.*.page", "tickets.detail.*")).isTrue();
        assertThat(overlaps("*", "people.page")).isTrue();
        assertThat(overlaps("tickets.*.page", "tickets.page")).isFalse();
        assertThat(overlaps("tickets.*", "people.*")).isFalse();
    }

    private static boolean matches(String pattern, String resource) {
        return UiResourcePattern.parse(pattern).matches(resource);
    }

    private static boolean includes(String pattern, String other) {
        return UiResourcePattern.parse(pattern).includes(UiResourcePattern.parse(other));
    }

    private static boolean overlaps(String pattern, String other) {
        return UiResourcePattern.parse(pattern).overlaps(UiResourcePattern.parse(other));
    }
}
