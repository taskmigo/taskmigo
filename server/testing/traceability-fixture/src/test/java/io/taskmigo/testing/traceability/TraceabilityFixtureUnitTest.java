package io.taskmigo.testing.traceability;

import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/// References that the discovery check expects from JUnit. The tests prove no product behavior, and the fingerprints
/// and IDs are not catalogue entries, so the traceability gate leaves this module out of its evidence.
///
/// A reference in a comment is not a declaration: `@Tag("testcase:EXAMPLE-TC-0900:comment0")`.
class TraceabilityFixtureUnitTest {

    /// Verifies that one method can declare two references.
    ///
    /// Given: a method with two Test Case tags and a string that looks like a third one.
    /// Expect: discovery lists the two tags.
    @Test
    @Tag("testcase:EXAMPLE-TC-0901:kdy40CB8")
    @Tag("testcase:EXAMPLE-TC-0902:bbbbbbbb")
    @DisplayName("declares two references")
    void shouldListBothWhenTwoAreDeclared() {
        String lookalike = "testcase:EXAMPLE-TC-0900:string00";
        lookalike.length();
    }

    /// Verifies that the invocations of a template count as one declaration.
    ///
    /// Given: a parameterized test with the values 1 and 2.
    /// Expect: discovery lists its reference once.
    @ParameterizedTest
    @ValueSource(ints = { 1, 2 })
    @Tag("testcase:EXAMPLE-TC-0903:cccccccc")
    @DisplayName("declares one reference for every value")
    void shouldListOnceWhenParameterized(int value) {
        Integer.toString(value);
    }

    /// Verifies that a disabled test still declares its reference.
    ///
    /// Given: a disabled test.
    /// Expect: discovery lists its reference.
    @Test
    @Disabled("Shows that a skipped test is still an implementation.")
    @Tag("testcase:EXAMPLE-TC-0904:dddddddd")
    @DisplayName("declares a reference while disabled")
    void shouldListWhenDisabled() {}

    /// Verifies that a test without a tag declares nothing.
    ///
    /// Given: a test without a Test Case tag.
    /// Expect: discovery lists no reference for it.
    @Test
    @DisplayName("declares no reference")
    void shouldListNothingWhenNoneIsDeclared() {}
}
