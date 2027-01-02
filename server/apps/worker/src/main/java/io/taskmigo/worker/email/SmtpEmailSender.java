package io.taskmigo.worker.email;

import io.taskmigo.email.EmailReasons;
import io.taskmigo.email.EmailTransport;
import io.taskmigo.email.delivery.application.api.EmailSendResult;
import io.taskmigo.email.delivery.application.api.EmailTransmission;
import jakarta.mail.MessagingException;
import jakarta.mail.Session;
import jakarta.mail.Transport;
import jakarta.mail.URLName;
import jakarta.mail.internet.MimeMessage;
import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Properties;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.SSLSocketFactory;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;

/// Sends one message over one SMTP transaction, with a sender built from the configuration of that attempt.
///
/// Nothing is sent before the connection is encrypted and the certificate and the host name are accepted.
class SmtpEmailSender implements DisposableBean {

    private static final Logger LOGGER = LoggerFactory.getLogger(SmtpEmailSender.class);

    private final SSLSocketFactory trust;
    private final Duration connectTimeout;
    private final Duration ioTimeout;
    private final Duration deadline;
    private final ScheduledExecutorService deadlines = Executors.newSingleThreadScheduledExecutor(task -> {
        Thread thread = new Thread(task, "email-send-deadline");
        thread.setDaemon(true);
        return thread;
    });

    SmtpEmailSender(String authorities, Duration connectTimeout, Duration ioTimeout, Duration deadline) {
        this.trust = MailTrust.socketFactory(authorities);
        this.connectTimeout = connectTimeout;
        this.ioTimeout = ioTimeout;
        this.deadline = deadline;
    }

    /// Never throws: every failure is a result. Neither the server's reply nor an exception is logged, because both
    /// can quote addresses.
    EmailSendResult send(EmailTransmission transmission) {
        DeadlineSocketFactory sockets = new DeadlineSocketFactory();
        AttemptSender sender = new AttemptSender(transmission);
        this.configure(sender, transmission, sockets);
        ScheduledFuture<?> expiry = this.deadlines.schedule(
            sockets::expire,
            this.deadline.toMillis(),
            TimeUnit.MILLISECONDS
        );
        Throwable failure = null;
        try {
            sender.send(message(sender, transmission));
        } catch (MessagingException | UnsupportedEncodingException | RuntimeException exception) {
            failure = sender.cause(exception);
        } finally {
            expiry.cancel(false);
        }
        RecordingSmtpTransport transport = sender.transport;
        EmailSendResult result =
            transport == null
                ? new EmailSendResult.Permanent(EmailReasons.PROCESSING_ERROR)
                : transport.result(failure);
        if (!(result instanceof EmailSendResult.Accepted)) {
            LOGGER.info("Email delivery {} was not sent: {}", transmission.deliveryId(), result);
        }
        return result;
    }

    private void configure(JavaMailSenderImpl sender, EmailTransmission transmission, DeadlineSocketFactory sockets) {
        sender.setProtocol("smtp");
        sender.setHost(transmission.host());
        sender.setPort(transmission.port());
        sender.setDefaultEncoding(StandardCharsets.UTF_8.name());
        String username = transmission.username();
        if (username != null) {
            sender.setUsername(username);
            sender.setPassword(transmission.password());
        }
        Properties properties = sender.getJavaMailProperties();
        properties.put("mail.smtp.auth", Boolean.toString(username != null));
        properties.put("mail.smtp.connectiontimeout", Long.toString(this.connectTimeout.toMillis()));
        properties.put("mail.smtp.timeout", Long.toString(this.ioTimeout.toMillis()));
        properties.put("mail.smtp.writetimeout", Long.toString(this.ioTimeout.toMillis()));
        properties.put("mail.smtp.socketFactory", sockets);
        properties.put("mail.smtp.socketFactory.fallback", "false");
        properties.put("mail.smtp.ssl.socketFactory", new DeadlineTlsSocketFactory(this.trust, sockets));
        properties.put("mail.smtp.ssl.checkserveridentity", "true");
        if (transmission.transport() == EmailTransport.TLS) {
            properties.put("mail.smtp.ssl.enable", "true");
        } else {
            properties.put("mail.smtp.starttls.enable", "true");
            properties.put("mail.smtp.starttls.required", "true");
        }
    }

    private static MimeMessage message(AttemptSender sender, EmailTransmission transmission)
        throws MessagingException, UnsupportedEncodingException
    {
        MimeMessage message = sender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, false, StandardCharsets.UTF_8.name());
        helper.setFrom(transmission.senderAddress(), transmission.senderName());
        helper.setTo(transmission.recipient());
        String replyTo = transmission.replyTo();
        if (replyTo != null) {
            helper.setReplyTo(replyTo);
        }
        helper.setSubject(transmission.subject());
        helper.setText(transmission.text(), false);
        return message;
    }

    @Override
    public void destroy() {
        this.deadlines.shutdownNow();
    }

    /// The sender of one attempt: it keeps its transport, and every attempt of a delivery has the same Message-ID.
    private static final class AttemptSender extends JavaMailSenderImpl {

        private final EmailTransmission transmission;
        private @Nullable RecordingSmtpTransport transport;

        private AttemptSender(EmailTransmission transmission) {
            this.transmission = transmission;
        }

        @Override
        public MimeMessage createMimeMessage() {
            String sender = this.transmission.senderAddress();
            String messageId = "<" + this.transmission.deliveryId() + sender.substring(sender.lastIndexOf('@')) + ">";
            return new MimeMessage(this.getSession()) {
                @Override
                protected void updateMessageID() throws MessagingException {
                    this.setHeader("Message-ID", messageId);
                }
            };
        }

        @Override
        protected Transport getTransport(Session session) {
            this.transport = new RecordingSmtpTransport(
                session,
                new URLName("smtp", this.transmission.host(), this.transmission.port(), null, null, null),
                this.transmission.transport() == EmailTransport.STARTTLS,
                this.transmission.username() != null
            );
            return this.transport;
        }

        /// The failure of the library behind the wrapper that Spring throws.
        private Throwable cause(Exception wrapper) {
            if (wrapper instanceof MailSendException send) {
                Exception[] failures = send.getMessageExceptions();
                if (failures.length > 0) {
                    return failures[0];
                }
            }
            Throwable cause = wrapper.getCause();
            return cause instanceof MessagingException ? cause : wrapper;
        }
    }
}
