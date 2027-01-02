package io.taskmigo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import io.taskmigo.email.delivery.configuration.BrokerUnusableException;
import io.taskmigo.foundation.spring.HealthEndpoint;
import java.io.IOException;
import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Stream;
import org.jspecify.annotations.NullMarked;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.rabbitmq.RabbitMQContainer;

/// Starts the real Web application against a RabbitMQ that is missing, unusable or failing. The reasons that the
/// broker check tells apart are covered with the Worker, which shares it.
@Tag("feature/email")
@NullMarked
class WebBrokerStartupIntegrationTest {

    private static final PostgreSQLContainer DATABASE = new PostgreSQLContainer("postgres:18.4-alpine");
    private static final RabbitMQContainer BROKER = new RabbitMQContainer("rabbitmq:4.3-alpine").withAdminPassword(
        "broker-secret-5c1e"
    );

    @BeforeAll
    static void startServices() {
        DATABASE.start();
        BROKER.start();
    }

    @AfterAll
    static void stopServices() {
        BROKER.stop();
        DATABASE.stop();
    }

    /**
     * Verifies that Web does not serve requests without a usable broker.
     *
     * Given: a missing address, or a broker that refuses connections.
     * Expect: the start fails with the reason.
     */
    @ParameterizedTest(name = "{0} {2}")
    @MethodSource("unusable")
    @Tag("testcase:MESSAGE-BROKER-TC-0012:nKAbFgh6")
    @Tag("testcase:MESSAGE-BROKER-TC-0014:IZUp8HDg")
    @Tag("requirement:EMAIL-FR-0009")
    @DisplayName("does not start without a usable RabbitMQ")
    void shouldFailToStartWhenBrokerCannotBeUsed(String property, String value, String cause) throws IOException {
        // Arrange
        Map<String, String> settings = running();
        if (value.equals("closed")) {
            try (ServerSocket closed = new ServerSocket(0)) {
                settings.put(property, String.valueOf(closed.getLocalPort()));
            }
        } else {
            settings.put(property, value);
        }

        // Act + Assert
        assertThatThrownBy(() -> start(settings))
            .isInstanceOf(BrokerUnusableException.class)
            .hasMessageContaining(cause);
    }

    static Stream<Arguments> unusable() {
        return Stream.of(
            Arguments.of("spring.rabbitmq.host", "", "SPRING_RABBITMQ_HOST"),
            Arguments.of("spring.rabbitmq.username", "", "SPRING_RABBITMQ_USERNAME"),
            Arguments.of("spring.rabbitmq.password", "", "SPRING_RABBITMQ_PASSWORD"),
            Arguments.of("spring.rabbitmq.port", "70000", "SPRING_RABBITMQ_PORT"),
            Arguments.of("spring.rabbitmq.virtual-host", "nowhere", "refuses the virtual host"),
            Arguments.of("spring.rabbitmq.port", "closed", "cannot be reached"),
            Arguments.of("spring.rabbitmq.password", "wrong", "refuses the credentials")
        );
    }

    /**
     * Verifies that an outage changes the readiness of Web only, and ends without a restart.
     *
     * Given: a ready Web application.
     * Expect: while RabbitMQ is stopped or frozen it is alive and not ready; afterwards it is ready again.
     */
    @ParameterizedTest(name = "{0}")
    @MethodSource("outages")
    @Tag("testcase:MESSAGE-BROKER-TC-0022:zbPrwTvd")
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("is alive but not ready while RabbitMQ is out, and recovers")
    void shouldBeNotReadyWhileBrokerIsOut(String outage) throws IOException, InterruptedException {
        try (ConfigurableApplicationContext web = start(running())) {
            await()
                .atMost(Duration.ofSeconds(20))
                .untilAsserted(() -> assertThat(probe(web, "ready")).isEqualTo(200));
            boolean frozen = outage.equals("frozen");

            // Act
            if (frozen) {
                BROKER.getDockerClient().pauseContainerCmd(BROKER.getContainerId()).exec();
            } else {
                BROKER.execInContainer("rabbitmqctl", "stop_app");
            }

            // Assert
            try {
                await()
                    .atMost(Duration.ofSeconds(60))
                    .untilAsserted(() -> assertThat(probe(web, "ready")).isEqualTo(503));
                assertThat(probe(web, "live")).isEqualTo(200);
            } finally {
                if (frozen) {
                    BROKER.getDockerClient().unpauseContainerCmd(BROKER.getContainerId()).exec();
                } else {
                    BROKER.execInContainer("rabbitmqctl", "start_app");
                }
            }
            await()
                .atMost(Duration.ofSeconds(90))
                .untilAsserted(() -> assertThat(probe(web, "ready")).isEqualTo(200));
        }
    }

    static Stream<String> outages() {
        return Stream.of("stopped", "frozen");
    }

    private static Map<String, String> running() {
        Map<String, String> settings = new LinkedHashMap<>();
        settings.put("spring.rabbitmq.host", BROKER.getHost());
        settings.put("spring.rabbitmq.port", String.valueOf(BROKER.getAmqpPort()));
        settings.put("spring.rabbitmq.username", BROKER.getAdminUsername());
        settings.put("spring.rabbitmq.password", BROKER.getAdminPassword());
        return settings;
    }

    private static ConfigurableApplicationContext start(Map<String, String> broker) {
        Map<String, String> settings = new LinkedHashMap<>(broker);
        settings.put("server.port", "0");
        settings.put("spring.datasource.url", DATABASE.getJdbcUrl());
        settings.put("spring.datasource.username", DATABASE.getUsername());
        settings.put("spring.datasource.password", DATABASE.getPassword());
        settings.put("spring.flyway.enabled", "true");
        settings.put("spring.flyway.locations", "classpath:db/migration");
        settings.put("taskmigo.oauth.signing-key-file", "build/test-data/oauth-signing-key.pem");
        settings.put("taskmigo.oauth.signing-key-auto-create", "true");
        settings.put("taskmigo.health.port", "0");
        settings.put("taskmigo.broker.startup-timeout", "3s");
        return new SpringApplicationBuilder(TaskmigoApplication.class).run(
            settings
                .entrySet()
                .stream()
                .map(e -> "--" + e.getKey() + "=" + e.getValue())
                .toArray(String[]::new)
        );
    }

    private static int probe(ConfigurableApplicationContext web, String kind) throws IOException, InterruptedException {
        URI uri = URI.create("http://localhost:" + web.getBean(HealthEndpoint.class).port() + "/health/" + kind);
        try (HttpClient http = HttpClient.newHttpClient()) {
            return http.send(HttpRequest.newBuilder(uri).build(), HttpResponse.BodyHandlers.discarding()).statusCode();
        }
    }
}
