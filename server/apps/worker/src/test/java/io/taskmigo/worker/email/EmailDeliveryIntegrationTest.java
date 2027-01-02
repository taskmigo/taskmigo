package io.taskmigo.worker.email;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.TaskmigoWorkerApplication;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.email.EmailCategory;
import io.taskmigo.email.delivery.application.api.EmailAttempt;
import io.taskmigo.email.delivery.application.api.EmailDeliveryService;
import io.taskmigo.email.delivery.application.api.EmailDispatchService;
import io.taskmigo.email.delivery.application.api.EmailHandler;
import io.taskmigo.email.delivery.application.api.EmailMaintenanceService;
import io.taskmigo.email.delivery.application.api.EmailOutcome;
import io.taskmigo.email.delivery.application.api.EmailPreparation;
import io.taskmigo.email.delivery.application.api.EmailQueues;
import io.taskmigo.email.delivery.application.api.EmailRequest;
import io.taskmigo.email.delivery.application.api.EmailSendResult;
import io.taskmigo.email.delivery.domain.RetryPolicy;
import io.taskmigo.email.secret.EncryptedSecret;
import io.taskmigo.email.secret.SecretKeyRing;
import io.taskmigo.identity.user.application.api.UserErasureListener;
import io.taskmigo.testing.postgres.ResettablePostgresTest;
import io.taskmigo.worker.email.ScriptedSmtpServer.Step;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;
import org.jspecify.annotations.NullMarked;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestConstructor;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.rabbitmq.RabbitMQContainer;

/// Runs the Worker with PostgreSQL, RabbitMQ and a scripted mail server. Only the waits between attempts are shorter.
@ResettablePostgresTest
@SpringBootTest(
    classes = TaskmigoWorkerApplication.class,
    properties = {
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration",
        "taskmigo.email.sweep-interval=1h",
        // The keys are test values: 32 zero bytes and 32 bytes of 0x01.
        "taskmigo.secrets.active-key=new:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "taskmigo.secrets.previous-keys=old:AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE=",
    }
)
@Import(EmailDeliveryIntegrationTest.Fixtures.class)
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@Tag("feature/email")
@NullMarked
class EmailDeliveryIntegrationTest {

    private static final RabbitMQContainer BROKER = new RabbitMQContainer("rabbitmq:4.3-alpine");
    private static final MailCertificates CERTIFICATES;
    private static final String RECIPIENT = "recipient@example.com";

    static {
        BROKER.start();
        try {
            CERTIFICATES = MailCertificates.create(Files.createTempDirectory("mail-certificates"));
        } catch (IOException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private final EmailDeliveryService deliveries;
    private final TransactionTemplate transaction;
    private final JdbcTemplate jdbc;
    private final RabbitTemplate rabbit;
    private final EmailQueues queues;
    private final FixtureHandler handler;
    private final EmailDispatchService dispatch;
    private final UserErasureListener erasure;
    private final EmailMaintenanceService maintenance;
    private ScriptedSmtpServer server;

    EmailDeliveryIntegrationTest(
        EmailDeliveryService deliveries,
        TransactionTemplate transaction,
        JdbcTemplate jdbc,
        RabbitTemplate rabbit,
        EmailQueues queues,
        FixtureHandler handler,
        EmailDispatchService dispatch,
        UserErasureListener emailUserErasure,
        EmailMaintenanceService maintenance
    ) throws IOException {
        this.deliveries = deliveries;
        this.transaction = transaction;
        this.jdbc = jdbc;
        this.rabbit = rabbit;
        this.queues = queues;
        this.handler = handler;
        this.dispatch = dispatch;
        this.erasure = emailUserErasure;
        this.maintenance = maintenance;
        this.server = new ScriptedSmtpServer(CERTIFICATES);
    }

    @DynamicPropertySource
    static void services(DynamicPropertyRegistry registry) {
        registry.add("spring.rabbitmq.host", BROKER::getHost);
        registry.add("spring.rabbitmq.port", BROKER::getAmqpPort);
        registry.add("spring.rabbitmq.username", BROKER::getAdminUsername);
        registry.add("spring.rabbitmq.password", BROKER::getAdminPassword);
        registry.add("taskmigo.email.ca-file", () -> CERTIFICATES.authority().toString());
    }

    @AfterEach
    void stopServer() throws IOException {
        this.server.close();
    }

    /**
     * Verifies that a requested email is sent once and leaves a timeline without its address.
     *
     * Given: a configured mail server.
     * Expect: the delivery becomes Sent after one message, and its audit events hold no email address.
     */
    @Test
    @Tag("requirement:EMAIL-BR-0002")
    @Tag("requirement:AUDIT-FR-0016")
    @DisplayName("sends a requested email once and records its timeline")
    void shouldSendOnceAndAuditWhenEmailIsRequested() {
        // Arrange
        this.configure(this.server.start().port());

        // Act
        UUID id = this.request();

        // Assert
        this.await(id, "SENT");
        assertThat(this.server.messages())
            .singleElement()
            .asString()
            .contains("To: " + RECIPIENT);
        List<String> events = this.jdbc
            .queryForList(
                "select operation || ' ' || changes_json from audit_logs where entity_id = ? order by occurred_at",
                String.class,
                id.toString()
            )
            .stream()
            .map(Objects::requireNonNull)
            .toList();
        assertThat(events)
            .hasSize(3)
            .noneSatisfy(event -> assertThat(event).contains("@"));
    }

    /**
     * Verifies that a temporary refusal is retried and that no second copy is sent.
     *
     * Given: a mail server that defers the recipient, and later accepts it.
     * Expect: the delivery is Retrying with its reason, then Sent with its second attempt, after one message.
     */
    @Test
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("retries a deferred recipient and sends one copy")
    void shouldRetryAndSendOnceWhenServerDefers() {
        // Arrange
        this.configure(this.server.reply(Step.RCPT, "451 later").start().port());
        UUID id = this.request();
        this.await(id, "RETRYING");

        // Act
        this.server.recover();

        // Assert
        this.await(id, "SENT");
        assertThat(this.server.messages()).hasSize(1);
        assertThat(this.number("select attempt from email_deliveries where id = ?", id)).isGreaterThan(1);
    }

    /**
     * Verifies that a feature cannot ask for an email apart from the change that causes it.
     *
     * Given: no transaction.
     * Expect: the request is refused and leaves no delivery.
     */
    @Test
    @Tag("testcase:EMAIL-DELIVERY-TC-0035:sy7wv_By")
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("refuses a request outside a transaction")
    void shouldRefuseRequestWhenNoTransactionIsActive() {
        // Arrange
        EmailRequest request = new EmailRequest(
            FixtureHandler.TEMPLATE,
            EmailCategory.OPERATIONAL,
            null,
            RECIPIENT,
            null,
            "en",
            Instant.now().plus(Duration.ofHours(1)),
            null
        );

        // Act + Assert
        assertThatThrownBy(() -> this.deliveries.request(request)).isInstanceOf(IllegalTransactionStateException.class);
        assertThat(this.jdbc.queryForObject("select count(*) from email_deliveries", Integer.class)).isZero();
    }

    @Test
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("fails after the fifth attempt with the last reason")
    void shouldFailAfterFiveAttemptsWhenServerKeepsDeferring() {
        // Arrange
        this.configure(this.server.reply(Step.RCPT, "451 later").start().port());

        // Act
        UUID id = this.request();

        // Assert
        this.await(id, "FAILED");
        assertThat(this.reason(id)).isEqualTo("temporary_server_error");
        assertThat(this.number("select attempt from email_deliveries where id = ?", id)).isEqualTo(5);
        assertThat(this.handler.outcomes.get(id)).containsExactly(
            "RETRYING",
            "RETRYING",
            "RETRYING",
            "RETRYING",
            "FAILED"
        );
    }

    @Test
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("never sends again once the content was handed over without an answer")
    void shouldStayUnknownWhenConnectionIsLostAfterTheContent() {
        // Arrange
        this.configure(this.server.drop(Step.CONTENT).start().port());

        // Act
        UUID id = this.request();

        // Assert
        this.await(id, "UNKNOWN");
        assertThat(this.reason(id)).isEqualTo("send_interrupted");
        this.pause(Duration.ofSeconds(3));
        assertThat(this.server.messages()).hasSize(1);
    }

    @Test
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("sends one copy when the same message is handed out again")
    void shouldSendOnceWhenMessageIsRedelivered() {
        // Arrange
        this.configure(this.server.start().port());
        UUID id = this.request();

        // Act
        for (int copy = 0; copy < 5; copy++) {
            this.rabbit.convertAndSend("", this.queues.work(), id + " 1");
        }

        // Assert
        this.await(id, "SENT");
        this.pause(Duration.ofSeconds(3));
        assertThat(this.server.messages()).hasSize(1);
    }

    /**
     * Verifies that one message that cannot be processed ends with a reason and blocks no other.
     *
     * Given: a handler that fails for one delivery at every claim.
     * Expect: that delivery is Failed after the broker gave up, and another one is sent.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("ends a poison message and keeps sending the others")
    void shouldEndPoisonDeliveryWhenHandlerAlwaysFails() {
        // Arrange
        this.configure(this.server.start().port());

        // Act
        UUID poison = this.request("poison");
        UUID healthy = this.request();

        // Assert
        this.await(healthy, "SENT");
        this.await(poison, "FAILED");
        assertThat(this.reason(poison)).isEqualTo("processing_error");
        assertThat(this.server.messages()).hasSize(1);
    }

    @Test
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("fails without an attempt when no mail server is configured")
    void shouldFailWhenNoServerIsConfigured() {
        // Act
        UUID id = this.request();

        // Assert
        this.await(id, "FAILED");
        assertThat(this.reason(id)).isEqualTo("not_configured");
    }

    /**
     * Verifies that a claim acts on the delivery as it is once locked, not as it was first read.
     *
     * Given: a claim that has read a waiting delivery and has not locked it yet.
     * Expect: a cancellation committed in that window stands, and nothing is sent.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("sends nothing when the delivery is cancelled while it is being claimed")
    void shouldSendNothingWhenCancelledDuringClaim() {
        // Arrange
        this.configure(this.server.start().port());
        Gate claim = this.handler.holdNextLock();
        UUID id = this.request("held");
        claim.awaitEntered();

        // Act
        this.inTransaction(() -> this.deliveries.cancel(id, "superseded"));
        claim.open();

        // Assert
        this.pause(Duration.ofSeconds(3));
        this.await(id, "CANCELLED");
        assertThat(this.server.messages()).isEmpty();
    }

    @Test
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("lets only one of two claims of the same attempt send")
    void shouldLeaveTheAttemptToTheFirstClaimWhenTwoAreConcurrent() {
        // Arrange
        this.configure(this.server.start().port());
        Gate claim = this.handler.holdNextLock();
        UUID id = this.request("held");
        claim.awaitEntered();

        // Act
        boolean claimed = this.dispatch.claim(id, 1).isPresent();
        claim.open();

        // Assert
        assertThat(claimed).isTrue();
        this.pause(Duration.ofSeconds(3));
        this.await(id, "SENDING");
        assertThat(this.server.messages()).isEmpty();
    }

    @Test
    @Tag("requirement:EMAIL-BR-0002")
    @DisplayName("does not write an erased address back when a result arrives late")
    void shouldKeepTheAddressErasedWhenResultIsRecordedDuringErasure() {
        // Arrange
        this.configure(this.server.start().port());
        UUID recipient = UUID.randomUUID();
        Gate claim = this.handler.holdNextLock();
        UUID id = this.request("held", recipient);
        claim.awaitEntered();
        assertThat(this.dispatch.claim(id, 1)).isPresent();
        claim.open();
        this.pause(Duration.ofSeconds(1));
        Gate completion = this.handler.holdNextLock();
        CompletableFuture<@Nullable Void> result = CompletableFuture.runAsync(() ->
            this.dispatch.complete(id, 1, new EmailSendResult.Accepted())
        );
        completion.awaitEntered();

        // Act
        this.inTransaction(() -> this.erasure.erase(recipient));
        completion.open();
        result.join();

        // Assert
        this.await(id, "SENT");
        assertThat(
            this.jdbc.queryForObject("select recipient_address from email_deliveries where id = ?", String.class, id)
        ).isNull();
    }

    /**
     * Verifies that the sweeper ends what no message will end any more.
     *
     * Given: a send that never reported back, and a waiting delivery whose time has passed.
     * Expect: the first is Unknown and the second Expired, neither sends, and both go after 90 days.
     */
    @Test
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("ends an interrupted send and an overdue delivery, and removes them after 90 days")
    void shouldEndAndLaterRemoveDeliveriesWhenTheirTimeHasPassed() {
        // Arrange
        this.configure(this.server.start().port());
        Gate first = this.handler.holdNextLock();
        UUID interrupted = this.request("held");
        first.awaitEntered();
        assertThat(this.dispatch.claim(interrupted, 1)).isPresent();
        first.open();
        this.pause(Duration.ofSeconds(1));
        Gate second = this.handler.holdNextLock();
        UUID overdue = this.request("held");
        second.awaitEntered();
        this.jdbc.update(
            "update email_deliveries set sending_at = current_timestamp - interval '1 hour' where id = ?",
            interrupted
        );
        this.jdbc.update(
            "update email_deliveries set not_after = current_timestamp - interval '1 second' where id = ?",
            overdue
        );

        // Act
        this.maintenance.sweep();
        second.open();

        // Assert
        this.await(interrupted, "UNKNOWN");
        this.await(overdue, "EXPIRED");
        assertThat(this.server.messages()).isEmpty();

        this.jdbc.update("update email_deliveries set finished_at = current_timestamp - interval '89 days'");
        this.maintenance.removeFinished();
        assertThat(this.deliveryCount()).isEqualTo(2);
        this.jdbc.update("update email_deliveries set finished_at = current_timestamp - interval '91 days'");
        this.maintenance.removeFinished();
        assertThat(this.deliveryCount()).isZero();
    }

    @Test
    @Tag("requirement:EMAIL-FR-0004")
    @DisplayName("sends with a password that a previous key encrypted")
    void shouldSendWhenPasswordWasEncryptedWithPreviousKey() {
        // Arrange
        int port = this.server.start().port();
        this.configure(port);
        EncryptedSecret password = SecretKeyRing.of(
            "old:AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE=",
            List.of()
        ).encrypt("password", "instance\nlocalhost\n" + port + "\nmailer");
        this.signIn(password.keyId(), password.nonce(), password.ciphertext());

        // Act
        UUID id = this.request();

        // Assert
        this.await(id, "SENT");
        assertThat(this.server.messages()).hasSize(1);
    }

    @Test
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("waits without sending while the key of the password is missing")
    void shouldRetryWhenKeyOfPasswordIsMissing() {
        // Arrange
        this.configure(this.server.start().port());
        this.signIn("removed", new byte[12], new byte[32]);

        // Act
        UUID id = this.request();

        // Assert
        this.await(id, "RETRYING");
        assertThat(this.reason(id)).isEqualTo("key_unavailable");
        assertThat(this.server.messages()).isEmpty();
    }

    /**
     * Verifies that a broker which is down delays mail and loses none.
     *
     * Given: a broker that refuses connections while an email is requested.
     * Expect: the publication stays incomplete, and one message is sent once the broker is back and a minute passed.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("keeps the publication while the broker is down and sends after it returns")
    void shouldSendOnceWhenBrokerReturns() throws IOException, InterruptedException {
        // Arrange
        this.configure(this.server.start().port());
        BROKER.execInContainer("rabbitmqctl", "stop_app");
        UUID id;
        try {
            // Act
            id = this.request();
            this.pause(Duration.ofSeconds(3));

            // Assert
            this.await(id, "QUEUED");
            assertThat(this.jdbc.queryForObject("select count(*) from event_publication", Integer.class)).isEqualTo(1);
        } finally {
            BROKER.execInContainer("rabbitmqctl", "start_app");
        }
        Instant end = Instant.now().plus(Duration.ofSeconds(150));
        while (!"SENT".equals(this.state(id)) && Instant.now().isBefore(end)) {
            this.maintenance.sweep();
            this.pause(Duration.ofSeconds(2));
        }
        this.await(id, "SENT");
        assertThat(this.server.messages()).hasSize(1);
    }

    /**
     * Verifies that a message which claims to be something else than text is consumed like any other.
     *
     * Given: a message on each queue with the content type of a serialized Java object.
     * Expect: both queues are emptied, and a delivery requested afterwards is sent.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("discards a message with a foreign content type and keeps working")
    void shouldKeepConsumingWhenContentTypeIsForeign() {
        // Arrange
        this.configure(this.server.start().port());
        MessageProperties properties = new MessageProperties();
        properties.setContentType(MessageProperties.CONTENT_TYPE_SERIALIZED_OBJECT);
        Message foreign = new Message("not an object".getBytes(StandardCharsets.UTF_8), properties);

        // Act
        for (int copy = 0; copy < 5; copy++) {
            this.rabbit.send("", this.queues.work(), foreign);
        }
        this.rabbit.send("", this.queues.deadLetter(), foreign);
        UUID id = this.request();

        // Assert
        this.await(id, "SENT");
        assertThat(this.unacknowledged(this.queues.work())).isEqualTo("0 0");
        assertThat(this.unacknowledged(this.queues.deadLetter())).isEqualTo("0 0");
    }

    /// The ready and the unacknowledged messages of a queue, as the broker reports them once they settle.
    private String unacknowledged(String queue) {
        String counts = "";
        Instant end = Instant.now().plus(Duration.ofSeconds(30));
        while (!"0 0".equals(counts) && Instant.now().isBefore(end)) {
            this.pause(Duration.ofSeconds(1));
            try {
                counts = BROKER.execInContainer(
                    "rabbitmqctl",
                    "-q",
                    "--no-table-headers",
                    "list_queues",
                    "name",
                    "messages_ready",
                    "messages_unacknowledged"
                )
                    .getStdout()
                    .lines()
                    .map(line -> line.split("\t"))
                    .filter(columns -> columns[0].equals(queue))
                    .map(columns -> columns[1] + " " + columns[2])
                    .findFirst()
                    .orElse("");
            } catch (IOException exception) {
                throw new IllegalStateException(exception);
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException(exception);
            }
        }
        return counts;
    }

    /**
     * Verifies that a database which is lost during a claim fails no message.
     *
     * Given: a connection that is terminated inside the claim, more often than the broker's delivery limit allows.
     * Expect: the message is tried again each time and sent once.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("sends after the database connection was lost during claims")
    void shouldSendWhenConnectionIsLostDuringClaim() {
        // Arrange
        this.configure(this.server.start().port());
        this.handler.terminate.set(6);

        // Act
        UUID id = this.request("killed");

        // Assert
        Instant end = Instant.now().plus(Duration.ofSeconds(120));
        while (!"SENT".equals(this.state(id)) && Instant.now().isBefore(end)) {
            this.pause(Duration.ofSeconds(1));
        }
        this.await(id, "SENT");
        assertThat(this.handler.terminate.get()).isNotPositive();
        assertThat(this.server.messages()).hasSize(1);
    }

    private void inTransaction(Runnable change) {
        AuditContext feature = AuditContext.system(
            "fixture",
            AuditExecutor.test("worker-test"),
            AuditCause.test("change")
        );
        AuditContexts.call(feature, () ->
            this.transaction.execute(status -> {
                change.run();
                return Boolean.TRUE;
            })
        );
    }

    private void configure(int port) {
        this.jdbc.update(
            """
            update email_server_configuration
            set version = version + 1, host = 'localhost', port = ?, transport = 'STARTTLS',
                sender_name = 'Taskmigo', sender_address = 'no-reply@example.com'
            """,
            port
        );
    }

    private void signIn(String keyId, byte[] nonce, byte[] ciphertext) {
        this.jdbc.update(
            """
            update email_server_configuration
            set username = 'mailer', secret_key_id = ?, secret_nonce = ?, secret_ciphertext = ?
            """,
            keyId,
            nonce,
            ciphertext
        );
    }

    private String state(UUID id) {
        return String.valueOf(
            this.jdbc.queryForObject("select state from email_deliveries where id = ?", String.class, id)
        );
    }

    private int deliveryCount() {
        return Objects.requireNonNull(this.jdbc.queryForObject("select count(*) from email_deliveries", Integer.class));
    }

    private UUID request() {
        return this.request("send");
    }

    private UUID request(String behaviour) {
        return this.request(behaviour, null);
    }

    private UUID request(String behaviour, @Nullable UUID recipientUserId) {
        AuditContext feature = AuditContext.system(
            "fixture",
            AuditExecutor.test("worker-test"),
            AuditCause.test("send")
        );
        EmailRequest request = new EmailRequest(
            FixtureHandler.TEMPLATE,
            EmailCategory.OPERATIONAL,
            recipientUserId,
            behaviour + "." + RECIPIENT,
            null,
            "en",
            Instant.now().plus(Duration.ofHours(1)),
            null
        );
        return Objects.requireNonNull(
            AuditContexts.call(feature, () -> this.transaction.execute(status -> this.deliveries.request(request)))
        );
    }

    private String reason(UUID id) {
        return String.valueOf(
            this.jdbc.queryForObject("select reason from email_deliveries where id = ?", String.class, id)
        );
    }

    private int number(String query, UUID id) {
        return Objects.requireNonNull(this.jdbc.queryForObject(query, Integer.class, id));
    }

    private void await(UUID id, String state) {
        Supplier<String> current = () -> this.state(id);
        Instant end = Instant.now().plus(Duration.ofSeconds(60));
        while (!state.equals(current.get()) && Instant.now().isBefore(end)) {
            this.pause(Duration.ofMillis(100));
        }
        assertThat(current.get()).isEqualTo(state);
    }

    private void pause(Duration time) {
        try {
            Thread.sleep(time);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }

    /// A feature that sends to the typed address and remembers what it was told.
    static final class FixtureHandler implements EmailHandler {

        static final String TEMPLATE = "test.fixture";
        /// How many of the next preparations of a `killed` delivery lose their database connection.
        private final AtomicInteger terminate = new AtomicInteger();
        private final JdbcTemplate jdbc;
        private final Map<UUID, List<String>> outcomes = new ConcurrentHashMap<>();
        private final AtomicReference<@Nullable Gate> next = new AtomicReference<>();

        FixtureHandler(JdbcTemplate jdbc) {
            this.jdbc = jdbc;
        }

        /// Holds the next transaction that locks, after it has read its delivery and before it locks it.
        Gate holdNextLock() {
            Gate gate = new Gate(new CountDownLatch(1), new CountDownLatch(1));
            this.next.set(gate);
            return gate;
        }

        @Override
        public void lock(EmailAttempt attempt) {
            Gate gate = this.next.getAndSet(null);
            if (gate != null) {
                gate.entered().countDown();
                await(gate.released());
            }
        }

        private static void await(CountDownLatch latch) {
            try {
                if (!latch.await(30, TimeUnit.SECONDS)) {
                    throw new IllegalStateException("The gate was not reached");
                }
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException(exception);
            }
        }

        @Override
        public String template() {
            return TEMPLATE;
        }

        @Override
        public EmailPreparation prepare(EmailAttempt attempt) {
            String address = Objects.requireNonNull(attempt.recipientAddress());
            if (address.startsWith("poison")) {
                throw new IllegalStateException("poison");
            }
            if (address.startsWith("killed") && this.terminate.getAndDecrement() > 0) {
                this.jdbc.queryForList("select pg_terminate_backend(pg_backend_pid())");
            }
            return new EmailPreparation.Ready(address.substring(address.indexOf('.') + 1), "Subject", "Text");
        }

        @Override
        public void outcome(EmailAttempt attempt, EmailOutcome outcome) {
            this.outcomes
                .computeIfAbsent(outcome.deliveryId(), _ -> Collections.synchronizedList(new ArrayList<>()))
                .add(outcome.state().name());
        }
    }

    /// A transaction that a test holds between two of its steps.
    record Gate(CountDownLatch entered, CountDownLatch released) {
        void awaitEntered() {
            FixtureHandler.await(this.entered);
        }

        void open() {
            this.released.countDown();
        }
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class Fixtures {

        @Bean
        FixtureHandler fixtureHandler(JdbcTemplate jdbc) {
            return new FixtureHandler(jdbc);
        }

        @Bean
        RetryPolicy retryPolicy() {
            Duration wait = Duration.ofSeconds(1);
            return new RetryPolicy(List.of(wait, wait, wait, wait));
        }
    }
}
