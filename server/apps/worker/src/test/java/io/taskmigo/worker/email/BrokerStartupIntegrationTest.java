package io.taskmigo.worker.email;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import io.taskmigo.TaskmigoWorkerApplication;
import io.taskmigo.email.delivery.application.api.EmailQueues;
import io.taskmigo.email.delivery.configuration.BrokerUnusableException;
import io.taskmigo.foundation.spring.HealthEndpoint;
import java.io.IOException;
import java.io.InputStream;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.NullMarked;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.amqp.core.AmqpAdmin;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ConfigurableApplicationContext;
import org.testcontainers.images.builder.Transferable;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.rabbitmq.RabbitMQContainer;
import org.testcontainers.utility.MountableFile;

/// Starts the real Worker against a RabbitMQ that is missing, wrong, old or failing.
@ExtendWith(OutputCaptureExtension.class)
@Tag("feature/email")
@NullMarked
class BrokerStartupIntegrationTest {

    private static final PostgreSQLContainer DATABASE = new PostgreSQLContainer("postgres:18.4-alpine");
    private static final RabbitMQContainer BROKER = new RabbitMQContainer("rabbitmq:4.3-alpine").withAdminPassword(
        "broker-secret-5c1e"
    );
    private static final String PASSWORD = "broker-secret-5c1e";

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
     * Verifies that an incomplete deployment does not start and never falls back to Spring's default broker.
     *
     * Given: a RabbitMQ that would accept a connection, and one wrong setting.
     * Expect: the start fails, names the setting and connects to nothing.
     */
    @ParameterizedTest(name = "{0} = {1}")
    @MethodSource("wrongSettings")
    @Tag("testcase:MESSAGE-BROKER-TC-0001:aKe38-so")
    @Tag("requirement:EMAIL-FR-0009")
    @DisplayName("stops at its start when a setting of RabbitMQ is missing or unusable")
    void shouldFailToStartWhenSettingIsWrong(
        String property,
        @Nullable String value,
        String variable
    ) throws IOException {
        try (ServerSocket listener = new ServerSocket(0)) {
            // Arrange
            listener.setSoTimeout(200);
            Map<String, String> settings = broker("localhost", listener.getLocalPort(), "guest", "guest");
            if (value == null) {
                settings.remove(property);
            } else {
                settings.put(property, value);
            }

            // Act + Assert
            assertThatThrownBy(() -> start(settings))
                .isInstanceOf(BrokerUnusableException.class)
                .hasMessageContaining(variable);
            assertThatThrownBy(listener::accept).isInstanceOf(SocketTimeoutException.class);
        }
    }

    static Stream<Arguments> wrongSettings() {
        return Stream.of(
            Arguments.of("spring.rabbitmq.host", null, "SPRING_RABBITMQ_HOST"),
            Arguments.of("spring.rabbitmq.host", " ", "SPRING_RABBITMQ_HOST"),
            Arguments.of("spring.rabbitmq.username", null, "SPRING_RABBITMQ_USERNAME"),
            Arguments.of("spring.rabbitmq.password", null, "SPRING_RABBITMQ_PASSWORD"),
            Arguments.of("spring.rabbitmq.port", "70000", "SPRING_RABBITMQ_PORT"),
            Arguments.of("spring.rabbitmq.host", "taskmigo:secret", "SPRING_RABBITMQ_HOST"),
            Arguments.of("spring.rabbitmq.host", "::1", "SPRING_RABBITMQ_HOST"),
            Arguments.of("spring.rabbitmq.addresses", "localhost:1,", "SPRING_RABBITMQ_ADDRESSES")
        );
    }

    /**
     * Verifies that a broker which cannot be used stops the start within the limit, and says why.
     *
     * Given: complete settings and a broker that refuses, stays silent or rejects them.
     * Expect: the start fails with the cause.
     */
    @ParameterizedTest(name = "{0}")
    @MethodSource("unusableBrokers")
    @Tag("testcase:MESSAGE-BROKER-TC-0002:o6NVR9lP")
    @Tag("requirement:EMAIL-FR-0009")
    @DisplayName("stops at its start when RabbitMQ cannot be used")
    void shouldFailToStartWhenBrokerCannotBeUsed(String problem, String cause) throws IOException {
        try (ServerSocket silent = new ServerSocket(0); ServerSocket closed = new ServerSocket(0)) {
            // Arrange
            Map<String, String> settings = running();
            switch (problem) {
                case "refused" -> {
                    closed.close();
                    settings.put("spring.rabbitmq.port", String.valueOf(closed.getLocalPort()));
                }
                case "silent" -> settings.put("spring.rabbitmq.port", String.valueOf(silent.getLocalPort()));
                case "password" -> settings.put("spring.rabbitmq.password", "wrong");
                default -> settings.put("spring.rabbitmq.virtual-host", "nowhere");
            }

            // Act + Assert
            assertThatThrownBy(() -> start(settings))
                .isInstanceOf(BrokerUnusableException.class)
                .hasMessageContaining(cause);
        }
    }

    static Stream<Arguments> unusableBrokers() {
        return Stream.of(
            Arguments.of("refused", "cannot be reached"),
            Arguments.of("silent", "cannot be reached"),
            Arguments.of("password", "refuses the credentials"),
            Arguments.of("virtual host", "refuses the virtual host")
        );
    }

    /**
     * Verifies that a broker without the queue features that email needs is refused.
     *
     * Given: a RabbitMQ 4.2.
     * Expect: the start fails and names the version that was found and the one that is needed.
     */
    @Test
    @Tag("testcase:MESSAGE-BROKER-TC-0002:o6NVR9lP")
    @Tag("requirement:EMAIL-FR-0009")
    @DisplayName("stops at its start when RabbitMQ is older than 4.3")
    void shouldFailToStartWhenBrokerIsTooOld() {
        try (RabbitMQContainer old = new RabbitMQContainer("rabbitmq:4.2-alpine")) {
            // Arrange
            old.start();
            Map<String, String> settings = broker(
                old.getHost(),
                old.getAmqpPort(),
                old.getAdminUsername(),
                old.getAdminPassword()
            );

            // Act + Assert
            assertThatThrownBy(() -> start(settings))
                .isInstanceOf(BrokerUnusableException.class)
                .hasMessageContaining("RabbitMQ 4.2")
                .hasMessageContaining("older than 4.3");
        }
    }

    /**
     * Verifies that TLS is checked, both for the authority and for the host name.
     *
     * Given: a TLS server with a certificate of a private authority that is valid for localhost.
     * Expect: the start fails while the authority is unknown, and for another host name once it is known.
     */
    @ParameterizedTest(name = "{0}")
    @MethodSource("certificateProblems")
    @Tag("testcase:MESSAGE-BROKER-TC-0002:o6NVR9lP")
    @Tag("requirement:EMAIL-FR-0009")
    @DisplayName("stops at its start when the certificate of RabbitMQ cannot be verified")
    void shouldFailToStartWhenCertificateCannotBeVerified(
        String host,
        boolean trusted,
        String cause
    ) throws IOException {
        MailCertificates certificates = MailCertificates.create(Files.createTempDirectory("broker-certificates"));
        try (ServerSocket server = certificates.server().getServerSocketFactory().createServerSocket(0)) {
            // Arrange
            Thread.ofVirtual().start(() -> handshakes(server));
            Map<String, String> settings = broker(host, server.getLocalPort(), "guest", "guest");
            settings.put("spring.rabbitmq.ssl.enabled", "true");
            if (trusted) {
                settings.put("spring.rabbitmq.ssl.bundle", "rabbitmq");
                settings.put(
                    "spring.ssl.bundle.pem.rabbitmq.truststore.certificate",
                    certificates.authority().toUri().toString()
                );
            }

            // Act + Assert
            assertThatThrownBy(() -> start(settings))
                .isInstanceOf(BrokerUnusableException.class)
                .hasMessageContaining(cause);
        }
    }

    static Stream<Arguments> certificateProblems() {
        return Stream.of(
            Arguments.of("localhost", false, "is not trusted"),
            Arguments.of("127.0.0.1", true, "does not belong to the host")
        );
    }

    /**
     * Verifies that a failed start writes the password nowhere.
     *
     * Given: a wrong password inside the configured address.
     * Expect: neither the error nor the output holds it.
     */
    @Test
    @Tag("testcase:MESSAGE-BROKER-TC-0003:Rtottgz7")
    @Tag("requirement:EMAIL-BR-0006")
    @DisplayName("keeps the password out of the output of a failed start")
    void shouldKeepPasswordOutOfOutputWhenStartFails(CapturedOutput output) {
        // Arrange
        Map<String, String> settings = running();
        settings.remove("spring.rabbitmq.host");
        settings.remove("spring.rabbitmq.username");
        settings.remove("spring.rabbitmq.password");
        settings.put(
            "spring.rabbitmq.addresses",
            "amqp://taskmigo:" + PASSWORD + "@" + BROKER.getHost() + ":" + BROKER.getAmqpPort()
        );

        // Act + Assert
        assertThatThrownBy(() -> start(settings)).isInstanceOf(BrokerUnusableException.class);
        assertThat(output.getAll()).doesNotContain(PASSWORD);
    }

    /**
     * Verifies that an address which cannot be read is refused before Spring reads it, and quotes it nowhere.
     *
     * Given: only an address with a password, and a mistake in it.
     * Expect: the start names the setting, and neither the error nor the output holds any part of the password.
     */
    @ParameterizedTest(name = "{0}")
    @MethodSource("unreadableAddresses")
    @Tag("testcase:MESSAGE-BROKER-TC-0011:Vx8nCO9w")
    @Tag("requirement:EMAIL-BR-0006")
    @DisplayName("keeps the password out of the output when the address cannot be read")
    void shouldRefuseAddressWithoutQuotingIt(String address, CapturedOutput output) {
        // Arrange
        Map<String, String> settings = running();
        settings.remove("spring.rabbitmq.host");
        settings.remove("spring.rabbitmq.username");
        settings.remove("spring.rabbitmq.password");
        settings.put("spring.rabbitmq.addresses", address);

        // Act + Assert
        assertThatThrownBy(() -> start(settings))
            .isInstanceOf(BrokerUnusableException.class)
            .hasMessageContaining("SPRING_RABBITMQ_ADDRESSES");
        assertThat(output.getAll()).doesNotContain("first-half").doesNotContain("second-half");
    }

    /**
     * Verifies that a password with `${...}` stays out of the output.
     *
     * Given: one that names nothing, which the broker refuses, and one that refers to itself.
     * Expect: the start fails with the reason, and the output holds no part of the password.
     */
    @ParameterizedTest(name = "{0}")
    @CsvSource({
        "first-half${nothing}second-half, refuses the credentials",
        "first-half${spring.rabbitmq.password}second-half, SPRING_RABBITMQ_PASSWORD cannot be read",
    })
    @Tag("testcase:MESSAGE-BROKER-TC-0024:7ZnydBbo")
    @Tag("requirement:EMAIL-BR-0006")
    @DisplayName("keeps a password with ${...} out of the output")
    void shouldKeepPasswordWithPlaceholderOutOfOutput(String password, String reason, CapturedOutput output) {
        // Arrange
        Map<String, String> settings = running();
        settings.put("spring.rabbitmq.password", password);

        // Act + Assert
        assertThatThrownBy(() -> start(settings))
            .isInstanceOf(BrokerUnusableException.class)
            .hasMessageContaining(reason);
        assertThat(output.getAll()).doesNotContain("first-half").doesNotContain("second-half");
    }

    /**
     * Verifies that a list of addresses which Spring cannot bind is refused without Spring's report, which quotes it.
     *
     * Given: addresses with a password, numbered from 1.
     * Expect: the start names the setting, and the output holds no part of the password.
     */
    @Test
    @Tag("testcase:MESSAGE-BROKER-TC-0025:--H3NEZj")
    @Tag("requirement:EMAIL-BR-0006")
    @DisplayName("keeps the password out of the output when the list of addresses has a gap")
    void shouldRefuseListWithGapWithoutQuotingIt(CapturedOutput output) {
        // Arrange
        Map<String, String> settings = running();
        settings.remove("spring.rabbitmq.host");
        settings.put("spring.rabbitmq.addresses[1]", "amqp://taskmigo:first-half-second-half@localhost:5672");

        // Act + Assert
        assertThatThrownBy(() -> start(settings))
            .isInstanceOf(BrokerUnusableException.class)
            .hasMessageContaining("SPRING_RABBITMQ_ADDRESSES");
        assertThat(output.getAll()).doesNotContain("first-half").doesNotContain("second-half");
    }

    /**
     * Verifies that a trust store without the switch for TLS does not silently connect in plain text.
     *
     * Given: a trust store and no `spring.rabbitmq.ssl.enabled`.
     * Expect: the start fails and says to turn TLS on.
     */
    @Test
    @Tag("testcase:MESSAGE-BROKER-TC-0026:jU14PWID")
    @Tag("requirement:EMAIL-FR-0009")
    @DisplayName("refuses a trust store while TLS is off")
    void shouldFailToStartWhenTrustStoreIsSetWithoutTls() {
        // Arrange
        Map<String, String> settings = running();
        settings.put("spring.rabbitmq.ssl.trust-store", "classpath:trust.p12");

        // Act + Assert
        assertThatThrownBy(() -> start(settings))
            .isInstanceOf(BrokerUnusableException.class)
            .hasMessageContaining("SPRING_RABBITMQ_SSL_ENABLED");
    }

    static Stream<String> unreadableAddresses() {
        return Stream.of(
            "amqp://taskmigo:first-half-second-half@localhost:abc",
            "amqp://taskmigo:first-half-second-half@:5672",
            "amqp://taskmigo:first-half@x:second-half@localhost:5672",
            "amqp://taskmigo:first-half,second-half@localhost:5672",
            "amqp://taskmigo:first-half/second-half@localhost:5672",
            "amqp://taskmigo:first-half%second-half@localhost:5672",
            "amqp://taskmigo:first-half@localhost:5672/first-half%zzsecond-half"
        );
    }

    /**
     * Verifies that an address cannot quietly turn off the TLS that is asked for.
     *
     * Given: TLS turned on with an `amqp://` address, in any spelling of true, or `amqps://` only in a later address.
     * Expect: the start fails and says to write `amqps://`.
     */
    @ParameterizedTest(name = "{0} {1}")
    @MethodSource("addressesWithoutTls")
    @Tag("testcase:MESSAGE-BROKER-TC-0023:1OGcp9mk")
    @Tag("requirement:EMAIL-FR-0009")
    @DisplayName("refuses an address that turns the TLS that is asked for off")
    void shouldFailToStartWhenAddressTurnsTlsOff(String enabled, String address) {
        // Arrange
        Map<String, String> settings = running();
        settings.put("spring.rabbitmq.ssl.enabled", enabled);
        settings.put("spring.rabbitmq.addresses", address);

        // Act + Assert
        assertThatThrownBy(() -> start(settings))
            .isInstanceOf(BrokerUnusableException.class)
            .hasMessageContaining("Write amqps://");
    }

    static Stream<Arguments> addressesWithoutTls() {
        return Stream.of(
            Arguments.of("true", "amqp://localhost:5672"),
            Arguments.of("yes", "amqp://localhost:5672"),
            Arguments.of("false", "localhost:5672,amqps://localhost:5671")
        );
    }

    /**
     * Verifies the deployment that the runbook describes: TLS of a private authority and a user of its own, with only
     * the documented permissions on its own virtual host.
     *
     * Given: such a user, and another one who may not declare queues.
     * Expect: the Worker starts and consumes with the first, and does not start with the second.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0009")
    @DisplayName("starts over TLS with the documented permissions and stops without them")
    void shouldStartWithDocumentedPermissionsOverTls() throws IOException, InterruptedException {
        MailCertificates certificates = MailCertificates.create(Files.createTempDirectory("broker-tls"));
        try (
            RabbitMQContainer secured = new RabbitMQContainer("rabbitmq:4.3-alpine")
                .withCopyFileToContainer(readable(certificates.authority()), "/certificates/ca.crt")
                .withCopyFileToContainer(readable(certificates.certificate()), "/certificates/server.crt")
                .withCopyFileToContainer(readable(certificates.key()), "/certificates/server.key")
                .withCopyToContainer(
                    Transferable.of(
                        """
                        listeners.ssl.default = 5671
                        ssl_options.cacertfile = /certificates/ca.crt
                        ssl_options.certfile = /certificates/server.crt
                        ssl_options.keyfile = /certificates/server.key
                        ssl_options.verify = verify_none
                        ssl_options.fail_if_no_peer_cert = false
                        """
                    ),
                    "/etc/rabbitmq/conf.d/20-tls.conf"
                )
        ) {
            // Arrange
            secured.start();
            control(secured, "add_vhost", "own");
            control(secured, "add_user", "documented", "documented");
            control(
                secured,
                "set_permissions",
                "-p",
                "own",
                "documented",
                "^taskmigo\\.email\\..*",
                "^(amq\\.default|taskmigo\\.email\\..*)$",
                "^taskmigo\\.email\\..*"
            );
            control(secured, "add_user", "limited", "limited");
            control(secured, "set_permissions", "-p", "own", "limited", "^$", ".*", ".*");
            Map<String, String> settings = broker("localhost", secured.getAmqpsPort(), "limited", "limited");
            settings.put("spring.rabbitmq.virtual-host", "own");
            settings.put("spring.rabbitmq.ssl.enabled", "true");
            settings.put("spring.rabbitmq.ssl.bundle", "rabbitmq");
            settings.put(
                "spring.ssl.bundle.pem.rabbitmq.truststore.certificate",
                certificates.authority().toUri().toString()
            );

            // Act + Assert
            assertThatThrownBy(() -> start(settings))
                .isInstanceOf(BrokerUnusableException.class)
                .hasMessageContaining("refuses to declare the queues");

            settings.put("spring.rabbitmq.username", "documented");
            settings.put("spring.rabbitmq.password", "documented");
            try (ConfigurableApplicationContext worker = start(settings)) {
                awaitReady(worker);
                awaitConsumed(worker);
            }
        }
    }

    /**
     * Verifies that a list of addresses with the credentials in it is a complete configuration.
     *
     * Given: only `spring.rabbitmq.addresses`.
     * Expect: the Worker starts and is ready.
     */
    @Test
    @Tag("testcase:MESSAGE-BROKER-TC-0006:-mwhoXJp")
    @Tag("requirement:EMAIL-FR-0009")
    @DisplayName("starts with a list of addresses and no separate host")
    void shouldStartWhenOnlyAddressesAreSet() {
        // Arrange
        Map<String, String> settings = running();
        settings.remove("spring.rabbitmq.host");
        settings.remove("spring.rabbitmq.port");
        settings.put("spring.rabbitmq.addresses", BROKER.getHost() + ":" + BROKER.getAmqpPort());

        // Act
        try (ConfigurableApplicationContext worker = start(settings)) {
            // Assert
            await()
                .atMost(Duration.ofSeconds(20))
                .untilAsserted(() -> assertThat(probe(worker, "ready")).isEqualTo(200));
        }
    }

    /**
     * Verifies that an outage changes readiness only, and ends without a restart.
     *
     * Given: a ready Worker.
     * Expect: while RabbitMQ is stopped or frozen it is alive and not ready; afterwards it is ready again.
     */
    @ParameterizedTest(name = "{0}")
    @MethodSource("outages")
    @Tag("testcase:MESSAGE-BROKER-TC-0008:mbQnSSrZ")
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("is alive but not ready while RabbitMQ is out, and recovers")
    void shouldBeNotReadyWhileBrokerIsOut(String outage, CapturedOutput output)
        throws IOException, InterruptedException
    {
        try (ConfigurableApplicationContext worker = start(running())) {
            awaitReady(worker);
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
                    .untilAsserted(() -> assertThat(probe(worker, "ready")).isEqualTo(503));
                assertThat(probe(worker, "live")).isEqualTo(200);
            } finally {
                if (frozen) {
                    BROKER.getDockerClient().unpauseContainerCmd(BROKER.getContainerId()).exec();
                } else {
                    BROKER.execInContainer("rabbitmqctl", "start_app");
                }
            }
            await()
                .atMost(Duration.ofSeconds(90))
                .untilAsserted(() -> assertThat(probe(worker, "ready")).isEqualTo(200));
            awaitConsumed(worker);
            assertThat(output.getAll()).contains("RabbitMQ is unavailable").doesNotContain(BROKER.getAdminPassword());
        }
    }

    static Stream<String> outages() {
        return Stream.of("stopped", "frozen");
    }

    private static MountableFile readable(Path file) {
        return MountableFile.forHostPath(file, 0644);
    }

    private static void control(RabbitMQContainer broker, String... arguments)
        throws IOException, InterruptedException
    {
        var result = broker.execInContainer(
            Stream.concat(Stream.of("rabbitmqctl"), Stream.of(arguments)).toArray(String[]::new)
        );
        assertThat(result.getExitCode()).as(result.getStderr()).isZero();
    }

    private static void awaitReady(ConfigurableApplicationContext worker) {
        await()
            .atMost(Duration.ofSeconds(20))
            .untilAsserted(() -> assertThat(probe(worker, "ready")).isEqualTo(200));
    }

    /// A message for a delivery that does not exist is taken from the queue and dropped, which shows that the Worker
    /// publishes and consumes.
    private static void awaitConsumed(ConfigurableApplicationContext worker) {
        String queue = worker.getBean(EmailQueues.class).work();
        worker.getBean(RabbitTemplate.class).convertAndSend("", queue, UUID.randomUUID() + " 1");
        AmqpAdmin admin = worker.getBean(AmqpAdmin.class);
        await()
            .atMost(Duration.ofSeconds(30))
            .untilAsserted(() -> {
                var information = Objects.requireNonNull(admin.getQueueInfo(queue));
                assertThat(information.getMessageCount()).isZero();
                assertThat(information.getConsumerCount()).isPositive();
            });
    }

    private static Map<String, String> running() {
        return broker(BROKER.getHost(), BROKER.getAmqpPort(), BROKER.getAdminUsername(), BROKER.getAdminPassword());
    }

    private static Map<String, String> broker(String host, int port, String username, String password) {
        Map<String, String> settings = new LinkedHashMap<>();
        settings.put("spring.rabbitmq.host", host);
        settings.put("spring.rabbitmq.port", String.valueOf(port));
        settings.put("spring.rabbitmq.username", username);
        settings.put("spring.rabbitmq.password", password);
        return settings;
    }

    private static ConfigurableApplicationContext start(Map<String, String> broker) {
        Map<String, String> settings = new LinkedHashMap<>(broker);
        settings.put("spring.datasource.url", DATABASE.getJdbcUrl());
        settings.put("spring.datasource.username", DATABASE.getUsername());
        settings.put("spring.datasource.password", DATABASE.getPassword());
        settings.put("spring.flyway.enabled", "true");
        settings.put("spring.flyway.locations", "classpath:db/migration");
        settings.put("taskmigo.health.port", "0");
        settings.put("taskmigo.broker.startup-timeout", "3s");
        return new SpringApplicationBuilder(TaskmigoWorkerApplication.class).run(
            settings
                .entrySet()
                .stream()
                .map(e -> "--" + e.getKey() + "=" + e.getValue())
                .toArray(String[]::new)
        );
    }

    private static int probe(ConfigurableApplicationContext worker, String kind)
        throws IOException, InterruptedException
    {
        URI uri = URI.create("http://localhost:" + worker.getBean(HealthEndpoint.class).port() + "/health/" + kind);
        try (HttpClient http = HttpClient.newHttpClient()) {
            return http.send(HttpRequest.newBuilder(uri).build(), HttpResponse.BodyHandlers.discarding()).statusCode();
        }
    }

    /// Takes every connection through the TLS handshake, which is where a client looks at the certificate.
    private static void handshakes(ServerSocket server) {
        while (!server.isClosed()) {
            try (Socket client = server.accept(); InputStream content = client.getInputStream()) {
                content.read();
            } catch (IOException ignored) {
                // The client gave up, which is what the test expects.
            }
        }
    }
}
