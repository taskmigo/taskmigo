package io.taskmigo.web.api.v0;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

@Tag("feature/platform")
class ApiReferenceIntegrationTest extends ApiIntegrationTestSupport {

    /**
     * Verifies that the public API reference offers no link that hands the API document to a third-party assistant.
     *
     * Given: an anonymous GET request for `/api/docs`.
     * Expect: a page whose Scalar configuration hides the "Open in" AI links.
     */
    @Test
    @DisplayName("hides third-party AI links in the API reference")
    void shouldHideAiLinksWhenApiReferenceIsServed() {
        // Arrange
        RestClient anonymous = RestClient.create("http://localhost:" + this.port());

        // Act
        String page = anonymous.get().uri("/api/docs").retrieve().body(String.class);

        // Assert
        assertThat(page).containsPattern("\"hideOpenInAiLinks\"\\s*:\\s*true");
    }
}
