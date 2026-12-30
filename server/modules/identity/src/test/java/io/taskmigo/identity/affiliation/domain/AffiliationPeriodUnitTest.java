package io.taskmigo.identity.affiliation.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.identity.affiliation.AffiliationException;
import io.taskmigo.identity.affiliation.AffiliationState;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("requirement:USER-BR-0007")
@Tag("feature/organizations")
@Tag("feature/people")
class AffiliationPeriodUnitTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 6, 15);

    @ParameterizedTest
    @CsvSource(
        nullValues = "-",
        textBlock = """
        2028-02-29, 2028-03-01, 2028-02-28T23:59:59Z,      UPCOMING
        2028-02-29, 2028-03-01, 2028-02-29T00:00:00Z,      CURRENT
        2028-02-29, 2028-03-01, 2028-03-01T23:59:59Z,      CURRENT
        2028-02-29, 2028-03-01, 2028-03-02T00:00:00Z,      ENDED
        2028-02-29, 2028-02-29, 2028-02-29T12:00:00Z,      CURRENT
        2028-02-29, -,          2040-01-01T00:00:00Z,      CURRENT
        2028-02-29, -,          2028-02-29T06:00:00+07:00, UPCOMING
        """
    )
    @Tag("testcase:PEOPLE-TC-0102:-Ws0SmNd")
    @DisplayName("gives the state by the date in UTC, on the first and last day and in a leap year")
    void shouldGiveStateByTheDateInUtc(
        LocalDate start,
        @Nullable LocalDate end,
        OffsetDateTime now,
        AffiliationState state
    ) {
        Clock clock = Clock.fixed(now.toInstant(), ZoneOffset.UTC);

        assertThat(new AffiliationPeriod(start, end).state(LocalDate.now(clock))).isEqualTo(state);
    }

    @Test
    @DisplayName("overlaps when two periods share a day")
    void shouldOverlapOnASharedDay() {
        assertThat(period(0, 5).overlaps(period(5, 9))).isTrue();
        assertThat(period(0, null).overlaps(period(500, 900))).isTrue();
        assertThat(period(0, 5).overlaps(period(6, null))).isFalse();
        assertThat(period(6, null).overlaps(period(0, 5))).isFalse();
    }

    @Test
    @DisplayName("refuses an end before the start and a date outside the supported years")
    void shouldRefuseImpossibleDays() {
        assertThatThrownBy(() -> period(1, 0)).isInstanceOf(AffiliationException.class);
        assertThatThrownBy(() -> new AffiliationPeriod(LocalDate.of(1899, 12, 31), null)).isInstanceOf(
            AffiliationException.class
        );
        assertThatThrownBy(() -> new AffiliationPeriod(TODAY, LocalDate.of(10_000, 1, 1))).isInstanceOf(
            AffiliationException.class
        );
    }

    @Test
    @DisplayName("keeps a started record started and an ended one ended")
    void shouldNotRewriteWhatHappened() {
        assertThatThrownBy(() -> period(0, null).requireChangeableTo(period(1, null), TODAY)).isInstanceOf(
            AffiliationException.class
        );
        assertThatThrownBy(() -> period(-9, -5).requireChangeableTo(period(-9, null), TODAY)).isInstanceOf(
            AffiliationException.class
        );
        period(-9, -5).requireChangeableTo(period(-8, -1), TODAY);
        period(-9, null).requireChangeableTo(period(-20, 0), TODAY);
        period(5, null).requireChangeableTo(period(1, 2), TODAY);
    }

    private static AffiliationPeriod period(int startsIn, @Nullable Integer endsIn) {
        return new AffiliationPeriod(TODAY.plusDays(startsIn), endsIn == null ? null : TODAY.plusDays(endsIn));
    }
}
