package io.taskmigo.authorization.statement;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class StatementTargetPathsUnitTest {

    /// Verifies that a target is compared with a route as a language, not by trying examples.
    ///
    /// Given: a target and a route whose variable part can be any single name.
    /// Expect: it may cover the route when any address fits both, and covers all of it only when every address fits.
    @ParameterizedTest
    @CsvSource(
        delimiter = '~',
        textBlock = """
        .*                                ~ /api/v0/acl-logs                          ~ true  ~ true
        /api/v0/.*                        ~ /api/v0/acl-logs/{requestId}              ~ true  ~ true
        /api/v0/acl-logs                  ~ /api/v0/acl-logs                          ~ true  ~ true
        /api/v0/acl-logs/?                ~ /api/v0/acl-logs                          ~ true  ~ true
        ^/api/v0/acl-logs$                ~ /api/v0/acl-logs                          ~ true  ~ true
        /api/v0/a[a-z]+-logs              ~ /api/v0/acl-logs                          ~ true  ~ true
        /api/v0/(users|acl-logs)          ~ /api/v0/acl-logs                          ~ true  ~ true
        /api/v0/acl.logs                  ~ /api/v0/acl-logs                          ~ true  ~ true
        /api/v0/acl\\-logs                ~ /api/v0/acl-logs                          ~ true  ~ true
        /api/v0/\\w+-\\w+                 ~ /api/v0/acl-logs                          ~ true  ~ true
        /api/v0/acl-logs/[0-9]+           ~ /api/v0/acl-logs/{requestId}              ~ true  ~ false
        /api/v0/acl-logs/[^/]+            ~ /api/v0/acl-logs/{requestId}              ~ true  ~ true
        /api/v0/acl-logs/.                ~ /api/v0/acl-logs/{requestId}              ~ true  ~ false
        /api/v0/acl-logs/[^/]+            ~ /api/v0/acl-logs/{requestId}/statements   ~ false ~ false
        /api/v0/acl-logs/.*               ~ /api/v0/acl-logs                          ~ false ~ false
        /api/v0/[^a].*                    ~ /api/v0/acl-logs                          ~ false ~ false
        /api/v0/users/.*                  ~ /api/v0/acl-logs                          ~ false ~ false
        /api/v0/ACL-LOGS                  ~ /api/v0/acl-logs                          ~ false ~ false
        /api/v0/users/a/statements        ~ /api/v0/users/{userId}/statements         ~ true  ~ false
        /api/v0/users/(a|b*)/statements   ~ /api/v0/users/{userId}/statements         ~ true  ~ false
        """
    )
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @Tag("issue:702")
    @DisplayName("tells whether a target covers a route")
    void shouldCompareWithRouteWhenPathHasVariables(
        String expression,
        String template,
        boolean mayCover,
        boolean coversAll
    ) {
        StatementTargetPaths paths = new StatementTargetPaths();

        assertThat(paths.mayCover(expression, template)).isEqualTo(mayCover);
        assertThat(paths.coversAll(expression, template)).isEqualTo(coversAll);
    }

    /// Verifies that two targets are compared by the addresses that both cover.
    ///
    /// Given: two targets.
    /// Expect: the answer is the same from both sides.
    @ParameterizedTest
    @CsvSource(
        delimiter = '~',
        textBlock = """
        /api/v0/.*                  ~ /api/v0/users             ~ true
        /api/v0/users/[0-9]+        ~ /api/v0/users/[a-f0-9]+   ~ true
        /api/v0/users/[0-9]+        ~ /api/v0/users/[a-f]+      ~ false
        /api/v0/(users|groups)      ~ /api/v0/(roles|groups)    ~ true
        /api/v0/users               ~ /api/v0/users/            ~ false
        /api/v0/users/?             ~ /api/v0/users             ~ true
        /api/v0/users/a*            ~ /api/v0/users/b*          ~ true
        """
    )
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @Tag("issue:702")
    @DisplayName("tells whether two targets share an address")
    void shouldFindSharedAddressWhenTargetsOverlap(String first, String second, boolean overlaps) {
        StatementTargetPaths paths = new StatementTargetPaths();

        assertThat(paths.overlap(first, second)).isEqualTo(overlaps);
        assertThat(paths.overlap(second, first)).isEqualTo(overlaps);
    }

    /// Verifies that a costly expression cannot hold up a change of access.
    ///
    /// Given: a long expression whose automaton would have exponentially many states when made deterministic.
    /// Expect: the comparison ends quickly, and covering stays uncertain rather than assumed.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @Tag("issue:702")
    @DisplayName("compares costly targets within budget")
    void shouldEndQuicklyWhenExpressionIsCostly() {
        StatementTargetPaths paths = new StatementTargetPaths();
        String costly = "/api/v0/(a|b|c)*a" + "(a|b|c)".repeat(40);

        long startedAt = System.nanoTime();
        boolean mayCover = paths.mayCover(costly, "/api/v0/{name}");
        boolean coversAll = paths.coversAll(costly, "/api/v0/{name}");
        Duration elapsed = Duration.ofNanos(System.nanoTime() - startedAt);

        assertThat(mayCover).isTrue();
        assertThat(coversAll).isFalse();
        assertThat(elapsed).isLessThan(Duration.ofSeconds(5));
    }

    /// Verifies that comparing two costly expressions does not use up the memory.
    ///
    /// Given: two long expressions that repeat with lengths that have no common divisor, so that nearly every pair of
    /// their states is reached with another set of states.
    /// Expect: the comparison ends quickly, and covering stays uncertain.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @Tag("issue:702")
    @DisplayName("compares two costly targets within budget")
    void shouldEndQuicklyWhenBothExpressionsAreCostly() {
        StatementTargetPaths paths = new StatementTargetPaths();
        String wide = "/api/v0/((" + "a".repeat(1960) + ")*|.*b)";
        String narrow = "/api/v0/(" + "a".repeat(1971) + ")*b";

        long startedAt = System.nanoTime();
        boolean includes = paths.includes(wide, narrow);
        paths.overlap(wide, narrow);
        Duration elapsed = Duration.ofNanos(System.nanoTime() - startedAt);

        assertThat(includes).isFalse();
        assertThat(elapsed).isLessThan(Duration.ofSeconds(5));
    }

    /// Verifies that many comparisons share one limit.
    ///
    /// Given: paths that share no address, asked about with enough work left and with almost none.
    /// Expect: without work left, an address may be shared and covering is not certain, also for paths read before.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @Tag("issue:702")
    @DisplayName("answers with the most access when the work is used up")
    void shouldAssumeMostAccessWhenWorkIsUsedUp() {
        StatementTargetPaths enough = new StatementTargetPaths();
        StatementTargetPaths little = new StatementTargetPaths(1200);

        assertThat(enough.overlap("/api/v0/users", "/api/v0/roles")).isFalse();
        assertThat(enough.coversAll("/api/v0/.*", "/api/v0/users")).isTrue();

        assertThat(little.coversAll("/api/v0/.*", "/api/v0/users")).isTrue();
        while (!little.overlap("/api/v0/users", "/api/v0/roles")) {
            assertThat(little.mayCover("/api/v0/.*", "/api/v0/users")).isTrue();
        }
        assertThat(little.mayCover("/api/v0/.*", "/other")).isTrue();
        assertThat(little.coversAll("/api/v0/.*", "/api/v0/users")).isFalse();
        assertThat(little.includes("/api/v0/.*", "/api/v0/groups")).isFalse();
    }

    /// Verifies that including is stricter than sharing an address.
    ///
    /// Given: a wide path and a narrow one, and the same path twice.
    /// Expect: only the wide one includes the other, and a path includes itself.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @Tag("issue:702")
    @DisplayName("tells whether one target includes another")
    void shouldIncludeWhenEveryAddressFits() {
        StatementTargetPaths paths = new StatementTargetPaths();

        assertThat(paths.includes("/api/v0/.*", "/api/v0/users/[0-9]+")).isTrue();
        assertThat(paths.includes("/api/v0/users/[0-9]+", "/api/v0/.*")).isFalse();
        assertThat(paths.includes("/api/v0/users/[0-9]+", "/api/v0/users/[0-9]+")).isTrue();
    }
}
