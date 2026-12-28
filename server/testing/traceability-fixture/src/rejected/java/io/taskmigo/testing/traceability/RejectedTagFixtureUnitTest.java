package io.taskmigo.testing.traceability;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/// A reference that JUnit cannot keep. The discovery check adds this file and expects discovery to fail.
class RejectedTagFixtureUnitTest {

    /// Verifies that a rejected tag is not lost silently.
    ///
    /// Given: a Test Case tag with a space, which JUnit does not allow.
    /// Expect: discovery fails and names the tag.
    @Test
    @Tag("testcase: EXAMPLE-TC-0906:ffffffff")
    @DisplayName("declares a tag that JUnit rejects")
    void shouldFailDiscovery() {}
}
