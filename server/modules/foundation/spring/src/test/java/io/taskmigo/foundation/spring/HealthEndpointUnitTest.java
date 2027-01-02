package io.taskmigo.foundation.spring;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.foundation.spring.health.ReadinessCheck;
import java.io.IOException;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/platform")
class HealthEndpointUnitTest {

    private final AtomicBoolean usable = new AtomicBoolean(true);
    private final HealthEndpoint endpoint = new HealthEndpoint(0, () -> Stream.<ReadinessCheck>of(this.usable::get));

    @Test
    @DisplayName("is ready only between the start and the close of the application, while every check passes")
    void shouldBeReadyOnlyWhileStartedAndEveryCheckPasses() throws IOException, InterruptedException {
        this.endpoint.start();
        try {
            assertThat(this.status("/health/ready")).isEqualTo(503);
            this.endpoint.accept();
            assertThat(this.status("/health/ready")).isEqualTo(200);
            this.usable.set(false);
            assertThat(this.status("/health/ready")).isEqualTo(503);
            assertThat(this.status("/health/live")).isEqualTo(200);
            this.usable.set(true);
            this.endpoint.drain();
            assertThat(this.status("/health/ready")).isEqualTo(503);
            assertThat(this.status("/health/live/other")).isEqualTo(404);
        } finally {
            this.endpoint.stop();
        }
    }

    @Test
    @DisplayName("answers while another client holds half of a request open")
    void shouldAnswerWhileAnotherRequestIsIncomplete() throws IOException, InterruptedException {
        this.endpoint.start();
        try (Socket stalled = new Socket("localhost", this.endpoint.port())) {
            stalled.getOutputStream().write("G".getBytes(StandardCharsets.US_ASCII));
            stalled.getOutputStream().flush();

            assertThat(this.status("/health/live")).isEqualTo(200);
        } finally {
            this.endpoint.stop();
        }
    }

    private int status(String path) throws IOException, InterruptedException {
        URI uri = URI.create("http://localhost:" + this.endpoint.port() + path);
        try (HttpClient http = HttpClient.newHttpClient()) {
            HttpRequest request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(3)).build();
            return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
        }
    }
}
