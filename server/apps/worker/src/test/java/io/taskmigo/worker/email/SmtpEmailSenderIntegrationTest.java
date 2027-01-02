package io.taskmigo.worker.email;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.email.EmailTransport;
import io.taskmigo.email.delivery.application.api.EmailSendResult;
import io.taskmigo.email.delivery.application.api.EmailSendResult.Accepted;
import io.taskmigo.email.delivery.application.api.EmailSendResult.Interrupted;
import io.taskmigo.email.delivery.application.api.EmailSendResult.Permanent;
import io.taskmigo.email.delivery.application.api.EmailSendResult.Temporary;
import io.taskmigo.email.delivery.application.api.EmailTransmission;
import io.taskmigo.worker.email.ScriptedSmtpServer.Step;
import java.io.IOException;
import java.net.ServerSocket;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.function.UnaryOperator;
import java.util.stream.Stream;
import org.jspecify.annotations.NullMarked;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Named;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

@Tag("feature/email")
@NullMarked
class SmtpEmailSenderIntegrationTest {

    @TempDir
    static Path directory;

    private static final Duration SHORT = Duration.ofSeconds(2);

    private static MailCertificates certificates;
    private static SmtpEmailSender sender;

    @BeforeAll
    static void trustTheTestAuthority() {
        certificates = MailCertificates.create(directory);
        sender = new SmtpEmailSender(certificates.authority().toString(), SHORT, Duration.ofSeconds(5), SHORT);
    }

    @AfterAll
    static void stop() {
        sender.destroy();
    }

    /**
     * Verifies what each way a mail server can fail means for the message.
     *
     * Given: a server that refuses, closes or stays silent at one step of the conversation.
     * Expect: a retry only when the server certainly did not accept the message, Unknown once the content was handed
     * over without a definite answer, and never more than one copy.
     */
    @ParameterizedTest
    @MethodSource("conversations")
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("maps each way a conversation can end to its result")
    void shouldReportTheResultWhenTheConversationEnds(
        UnaryOperator<ScriptedSmtpServer> script,
        EmailSendResult expected,
        int received
    ) throws IOException {
        // Arrange
        try (ScriptedSmtpServer server = script.apply(new ScriptedSmtpServer(certificates)).start()) {
            // Act
            EmailSendResult result = sender.send(
                message("localhost", server.port(), EmailTransport.STARTTLS, "mailer")
            );

            // Assert
            assertThat(result).isEqualTo(expected);
            assertThat(server.messages()).hasSize(received);
        }
    }

    static Stream<Arguments> conversations() {
        Temporary busy = new Temporary("temporary_server_error");
        Temporary lost = new Temporary("connection_failed");
        return Stream.of(
            conversation("accepted", server -> server, new Accepted(), 1),
            conversation("closed after accepting", server -> server.drop(Step.CONTENT), new Interrupted(), 1),
            conversation("silent after the content", server -> server.stall(Step.CONTENT), new Interrupted(), 1),
            conversation("greeting refused", s -> s.reply(Step.GREETING, "554 no"), permanent("server_refused"), 0),
            conversation("greeting deferred", s -> s.reply(Step.GREETING, "421 later"), busy, 0),
            conversation("EHLO refused", s -> s.reply(Step.EHLO, "550 no"), permanent("server_refused"), 0),
            conversation("no STARTTLS", ScriptedSmtpServer::withoutStartTls, permanent("tls_unavailable"), 0),
            conversation("STARTTLS deferred", s -> s.reply(Step.STARTTLS, "454 later"), busy, 0),
            conversation(
                "no sign-in offered",
                ScriptedSmtpServer::withoutAuthentication,
                permanent("authentication_failed"),
                0
            ),
            conversation("sign-in refused", s -> s.reply(Step.AUTH, "535 no"), permanent("authentication_failed"), 0),
            conversation("sender refused", s -> s.reply(Step.MAIL, "550 no"), permanent("sender_refused"), 0),
            conversation("sender deferred", s -> s.reply(Step.MAIL, "451 later"), busy, 0),
            conversation("recipient refused", s -> s.reply(Step.RCPT, "550 no"), permanent("recipient_refused"), 0),
            conversation("recipient deferred", s -> s.reply(Step.RCPT, "450 later"), busy, 0),
            conversation("DATA refused", s -> s.reply(Step.DATA, "554 no"), permanent("message_rejected"), 0),
            conversation("content refused", s -> s.reply(Step.CONTENT, "552 no"), permanent("message_rejected"), 1),
            conversation("content deferred", s -> s.reply(Step.CONTENT, "451 later"), busy, 1),
            conversation("closed after the greeting", s -> s.drop(Step.EHLO), lost, 0),
            conversation("silent after the greeting", s -> s.stall(Step.EHLO), lost, 0),
            conversation("closed at sign-in", s -> s.drop(Step.AUTH), lost, 0),
            conversation("silent at sign-in", s -> s.stall(Step.AUTH), lost, 0),
            conversation("closed at STARTTLS", s -> s.drop(Step.STARTTLS), lost, 0),
            conversation("sign-in offered after STARTTLS", s -> s.authenticationOnlyWhenEncrypted(), new Accepted(), 1),
            conversation(
                "greeting after STARTTLS deferred",
                s -> s.authenticationOnlyWhenEncrypted().reply(Step.EHLO_AGAIN, "421 later"),
                busy,
                0
            ),
            conversation(
                "greeting after STARTTLS deferred with sign-in already offered",
                s -> s.reply(Step.EHLO_AGAIN, "421 later"),
                busy,
                0
            ),
            conversation("closed at the recipient", s -> s.drop(Step.RCPT), lost, 0),
            conversation("silent at the greeting", s -> s.stall(Step.GREETING), lost, 0),
            conversation("silent at STARTTLS", s -> s.stall(Step.STARTTLS), lost, 0),
            conversation("silent at the recipient", s -> s.stall(Step.RCPT), lost, 0)
        );
    }

    /**
     * Verifies that mail leaves only over a connection with a trusted certificate for the host.
     *
     * Given: a server whose certificate comes from a private authority and names `localhost`.
     * Expect: it is accepted with the authority, over STARTTLS and TLS, and refused without it or under another name.
     */
    @ParameterizedTest
    @MethodSource("transports")
    @Tag("requirement:EMAIL-FR-0005")
    @DisplayName("sends only over a trusted certificate for the host")
    void shouldRequireATrustedCertificateWhenConnecting(EmailTransport transport) throws IOException {
        // Arrange
        ScriptedSmtpServer script = new ScriptedSmtpServer(certificates);
        SmtpEmailSender publicOnly = new SmtpEmailSender("", SHORT, SHORT, SHORT);
        try (ScriptedSmtpServer server = (transport == EmailTransport.TLS ? script.implicitTls() : script).start()) {
            // Act
            EmailSendResult trusted = sender.send(message("localhost", server.port(), transport, null));
            EmailSendResult unknownAuthority = publicOnly.send(message("localhost", server.port(), transport, null));
            EmailSendResult otherName = sender.send(message("127.0.0.1", server.port(), transport, null));

            // Assert
            assertThat(trusted).isEqualTo(new Accepted());
            assertThat(unknownAuthority).isEqualTo(permanent("certificate_invalid"));
            assertThat(otherName).isEqualTo(permanent("certificate_invalid"));
            assertThat(server.messages()).hasSize(1);
        } finally {
            publicOnly.destroy();
        }
    }

    static Stream<EmailTransport> transports() {
        return Stream.of(EmailTransport.STARTTLS, EmailTransport.TLS);
    }

    /**
     * Verifies that one attempt ends at its deadline however slowly the server answers.
     *
     * Given: a server that answers one command forever, a line at a time, over STARTTLS or TLS.
     * Expect: the connection is closed at the deadline, long before a read would time out, and the message is tried
     * again.
     */
    @ParameterizedTest
    @MethodSource("transports")
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("ends an attempt at its deadline")
    void shouldCloseTheConnectionWhenTheDeadlinePasses(EmailTransport transport) throws IOException {
        // Arrange
        ScriptedSmtpServer script = new ScriptedSmtpServer(certificates).drip(Step.MAIL);
        try (ScriptedSmtpServer server = (transport == EmailTransport.TLS ? script.implicitTls() : script).start()) {
            // Act
            Instant started = Instant.now();
            EmailSendResult result = sender.send(message("localhost", server.port(), transport, null));

            // Assert
            assertThat(result).isEqualTo(new Temporary("connection_failed"));
            assertThat(Duration.between(started, Instant.now())).isBetween(SHORT, SHORT.plusSeconds(2));
        }
    }

    @Test
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("retries when nothing listens")
    void shouldRetryWhenConnectionIsRefused() throws IOException {
        // Arrange
        int unused;
        try (ServerSocket socket = new ServerSocket(0)) {
            unused = socket.getLocalPort();
        }

        // Act
        EmailSendResult result = sender.send(message("localhost", unused, EmailTransport.STARTTLS, null));

        // Assert
        assertThat(result).isEqualTo(new Temporary("connection_failed"));
    }

    @Test
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("keeps one message identifier for every attempt")
    void shouldKeepTheMessageIdentifierWhenAnAttemptIsRepeated() throws IOException {
        // Arrange
        UUID delivery = UUID.randomUUID();
        try (ScriptedSmtpServer server = new ScriptedSmtpServer(certificates).start()) {
            // Act
            sender.send(transmission(delivery, 1, "localhost", server.port(), EmailTransport.STARTTLS, null));
            sender.send(transmission(delivery, 2, "localhost", server.port(), EmailTransport.STARTTLS, null));

            // Assert
            assertThat(server.messages())
                .hasSize(2)
                .allSatisfy(message ->
                    assertThat(message)
                        .contains("Message-ID: <" + delivery + "@example.com>")
                        .contains("Reply-To: replies@example.com")
                );
        }
    }

    private static Arguments conversation(
        String name,
        UnaryOperator<ScriptedSmtpServer> script,
        EmailSendResult expected,
        int received
    ) {
        return Arguments.of(Named.of(name, script), expected, received);
    }

    private static Permanent permanent(String reason) {
        return new Permanent(reason);
    }

    private static EmailTransmission message(
        String host,
        int port,
        EmailTransport transport,
        @Nullable String username
    ) {
        return transmission(UUID.randomUUID(), 1, host, port, transport, username);
    }

    private static EmailTransmission transmission(
        UUID delivery,
        int attempt,
        String host,
        int port,
        EmailTransport transport,
        @Nullable String username
    ) {
        return new EmailTransmission(
            delivery,
            attempt,
            host,
            port,
            transport,
            "Thư Taskmigo",
            "no-reply@example.com",
            "replies@example.com",
            username,
            username == null ? null : "password",
            "operator@example.com",
            "Taskmigo test email",
            "This is a test."
        );
    }
}
