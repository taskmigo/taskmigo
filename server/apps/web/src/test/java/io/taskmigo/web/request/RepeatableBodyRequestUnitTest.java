package io.taskmigo.web.request;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.request.UnreadableBodyException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

@Tag("requirement:AUTHORIZATION-FR-0017")
@Tag("feature/access")
@Tag("feature/platform")
class RepeatableBodyRequestUnitTest {

    /// Verifies that Access Control and the controller see the same body.
    /// Given: a JSON body with a list.
    /// Expect: the list can be read for a condition, a field that is not there is null, one that the operation does
    /// not accept fails, and the controller still reads
    /// every byte.
    @Tag("testcase:ACCESS-TC-0036:x_mKAQnb")
    @Test
    @DisplayName("lets the controller read a body that a condition has read")
    void shouldRepeatBodyWhenConditionHasReadIt() throws IOException {
        byte[] content = "{\"roleIds\":[\"a\",\"b\"],\"name\":\"é\"}".getBytes(StandardCharsets.UTF_8);
        RepeatableBodyRequest request = request(content);
        JsonRequestBody body = new JsonRequestBody(request, Set.of("roleIds", "groupIds", "name"));

        assertThat(body.list("roleIds")).containsExactly("a", "b");
        assertThat(body.list("groupIds")).isNull();
        assertThatThrownBy(() -> body.list("roles")).isInstanceOf(UnreadableBodyException.class);
        assertThatThrownBy(() -> body.list("name")).isInstanceOf(UnreadableBodyException.class);
        assertThat(request.getInputStream().readAllBytes()).isEqualTo(content);
    }

    /// Verifies that a huge body is not held in memory for a condition, and not cut for the controller.
    /// Given: a body one byte longer than the limit and more behind it.
    /// Expect: a condition cannot read it, and the controller still reads every byte.
    @Tag("testcase:ACCESS-TC-0036:x_mKAQnb")
    @Test
    @DisplayName("does not read an oversized body for a condition")
    void shouldFailForConditionWhenBodyIsTooLong() throws IOException {
        byte[] content = " ".repeat(RepeatableBodyRequest.LIMIT + 10).getBytes(StandardCharsets.UTF_8);
        RepeatableBodyRequest request = request(content);

        assertThatThrownBy(() -> new JsonRequestBody(request, Set.of("roleIds")).list("roleIds")).isInstanceOf(
            UnreadableBodyException.class
        );
        assertThat(request.getInputStream().readAllBytes()).isEqualTo(content);
    }

    private static RepeatableBodyRequest request(byte[] content) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v0/users");
        request.setContentType("application/json");
        request.setContent(content);
        return new RepeatableBodyRequest(request);
    }
}
