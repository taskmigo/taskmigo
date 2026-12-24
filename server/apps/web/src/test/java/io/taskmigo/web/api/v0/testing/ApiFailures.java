package io.taskmigo.web.api.v0.testing;

import static org.assertj.core.api.Assertions.assertThat;

import org.jspecify.annotations.NullMarked;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Asserts the error contract that every rejected API request shares.
@NullMarked
public final class ApiFailures {

    private ApiFailures() {}

    /// Asserts the status, the machine-readable error code and an envelope without data.
    public static void assertFailure(HttpClientErrorException exception, HttpStatus status, String code) {
        JsonNode response = JsonMapper.builder().build().readTree(exception.getResponseBodyAsString());
        assertThat(exception.getStatusCode()).isEqualTo(status);
        assertThat(response.path("success").asBoolean()).isFalse();
        assertThat(response.path("statusCode").asInt()).isEqualTo(status.value());
        assertThat(response.path("error").path("code").asString()).isEqualTo(code);
        assertThat(response.path("data").isNull()).isTrue();
    }
}
