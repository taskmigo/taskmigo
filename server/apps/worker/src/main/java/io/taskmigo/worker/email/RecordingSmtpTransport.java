package io.taskmigo.worker.email;

import io.taskmigo.email.EmailReasons;
import io.taskmigo.email.delivery.application.api.EmailSendResult;
import jakarta.mail.AuthenticationFailedException;
import jakarta.mail.MessagingException;
import jakarta.mail.Session;
import jakarta.mail.URLName;
import java.io.IOException;
import java.io.OutputStream;
import org.eclipse.angus.mail.smtp.SMTPAddressFailedException;
import org.eclipse.angus.mail.smtp.SMTPSendFailedException;
import org.eclipse.angus.mail.smtp.SMTPSenderFailedException;
import org.eclipse.angus.mail.smtp.SMTPTransport;
import org.jspecify.annotations.Nullable;

/// Remembers how far the conversation got and what refused it, which the exceptions of the library do not tell.
///
/// One instance serves one attempt.
final class RecordingSmtpTransport extends SMTPTransport {

    private final boolean startTlsRequired;
    private final boolean authenticationRequired;
    private SmtpStage stage = SmtpStage.CONNECT;
    private int replyCode;
    private boolean greetingRefused;
    private boolean greeted;
    private boolean encrypted;
    private boolean accepted;

    RecordingSmtpTransport(Session session, URLName url, boolean startTlsRequired, boolean authenticationRequired) {
        super(session, url);
        this.startTlsRequired = startTlsRequired;
        this.authenticationRequired = authenticationRequired;
    }

    /// What the attempt learned, from what was recorded and what was thrown.
    EmailSendResult result(@Nullable Throwable failure) {
        if (this.accepted) {
            return new EmailSendResult.Accepted();
        }
        if (failure == null) {
            // The library returned without sending the content.
            return new EmailSendResult.Permanent(EmailReasons.PROCESSING_ERROR);
        }
        if (!this.greetingRefused && this.offeredNoStartTls()) {
            return new EmailSendResult.Permanent(EmailReasons.TLS_UNAVAILABLE);
        }
        return SmtpFailureClassifier.classify(this.stage, this.replyCode, this.greetingRefused, failure);
    }

    private boolean tlsMissing() {
        // Only a greeting that was answered says what the server offers.
        return (
            this.startTlsRequired &&
            this.greeted &&
            this.stage == SmtpStage.EHLO &&
            !this.encrypted &&
            !this.supportsExtension("STARTTLS")
        );
    }

    @Override
    protected synchronized boolean protocolConnect(
        @Nullable String host,
        int port,
        @Nullable String user,
        @Nullable String password
    ) throws MessagingException {
        this.stage = SmtpStage.CONNECT;
        try {
            boolean connected = super.protocolConnect(host, port, user, password);
            // The library connects without authenticating when the server offers no authentication.
            if (connected && this.authenticationRequired && !this.supportsExtension("AUTH")) {
                this.stage = SmtpStage.AUTHENTICATION;
                this.replyCode = 530;
                throw new AuthenticationFailedException("The server offers no authentication");
            }
            if (!connected) {
                this.stage = SmtpStage.AUTHENTICATION;
                this.replyCode = this.getLastReturnCode();
            }
            return connected;
        } catch (AuthenticationFailedException exception) {
            this.stage = SmtpStage.AUTHENTICATION;
            if (this.replyCode == 0) {
                this.replyCode = this.signInReply(exception);
            }
            throw exception;
        } catch (MessagingException exception) {
            if (this.tlsMissing()) {
                this.stage = SmtpStage.STARTTLS;
            } else if (this.replyCode == 0) {
                this.replyCode = this.getLastReturnCode();
            }
            throw exception;
        }
    }

    /// The reply that ended the sign-in, or -1 when the connection gave out instead. The library reports a lost or
    /// silent connection as a failed authentication too.
    private int signInReply(AuthenticationFailedException failure) {
        int code = this.getLastReturnCode();
        if (code >= 400) {
            return code;
        }
        Throwable cause = failure;
        for (int depth = 0; cause != null && depth < 20; depth++) {
            if (cause instanceof IOException) {
                return -1;
            }
            cause =
                cause instanceof MessagingException wrapper && wrapper.getNextException() != null
                    ? wrapper.getNextException()
                    : cause.getCause();
        }
        return code == -1 ? -1 : 535;
    }

    /// Whether the failure is a server that cannot encrypt the connection.
    private boolean offeredNoStartTls() {
        return this.startTlsRequired && this.stage == SmtpStage.STARTTLS && !this.encrypted && this.replyCode < 400;
    }

    @Override
    protected boolean ehlo(String domain) throws MessagingException {
        this.stage = SmtpStage.EHLO;
        boolean answered = super.ehlo(domain);
        if (answered) {
            this.greeted = true;
        } else if (this.encrypted) {
            // The library ignores a refused greeting after STARTTLS and goes on with what the server offered before
            // it, so the next command would fail and be blamed for it.
            this.replyCode = this.getLastReturnCode();
            throw new MessagingException("The greeting after STARTTLS was not answered");
        } else if (this.getLastReturnCode() >= 500) {
            this.greetingRefused = true;
        }
        return answered;
    }

    @Override
    protected void helo(String domain) throws MessagingException {
        this.stage = SmtpStage.EHLO;
        try {
            super.helo(domain);
            this.greeted = true;
        } catch (MessagingException exception) {
            this.replyCode = this.getLastReturnCode();
            throw exception;
        }
    }

    @Override
    protected void startTLS() throws MessagingException {
        this.stage = SmtpStage.STARTTLS;
        try {
            super.startTLS();
            this.encrypted = true;
        } catch (MessagingException exception) {
            int code = this.getLastReturnCode();
            // A handshake that fails after the server agreed is no refusal.
            this.replyCode = code >= 400 ? code : 0;
            this.encrypted = true;
            throw exception;
        }
    }

    @Override
    protected void mailFrom() throws MessagingException {
        this.stage = SmtpStage.SENDER;
        try {
            super.mailFrom();
        } catch (MessagingException exception) {
            this.replyCode = this.refusedWith(exception);
            throw exception;
        }
    }

    @Override
    protected void rcptTo() throws MessagingException {
        this.stage = SmtpStage.RECIPIENT;
        try {
            super.rcptTo();
        } catch (MessagingException exception) {
            this.replyCode = this.refusedWith(exception);
            throw exception;
        }
    }

    @Override
    protected OutputStream data() throws MessagingException {
        this.stage = SmtpStage.DATA;
        this.replyCode = 0;
        try {
            return super.data();
        } catch (MessagingException exception) {
            this.replyCode = this.refusedWith(exception);
            throw exception;
        }
    }

    @Override
    protected void finishData() throws IOException, MessagingException {
        try {
            super.finishData();
            this.accepted = true;
        } catch (MessagingException exception) {
            this.replyCode = this.refusedWith(exception);
            throw exception;
        }
    }

    /// The reply that refused a command, -1 when the server closed the connection instead, or 0 when neither is known.
    private int refusedWith(MessagingException failure) {
        int code = replyCodeOf(failure);
        if (code != 0) {
            return code;
        }
        return this.getLastReturnCode() == -1 ? -1 : 0;
    }

    /// The reply that the server gave to the refused command, or 0 when it gave none.
    private static int replyCodeOf(MessagingException failure) {
        Throwable current = failure;
        for (int depth = 0; current != null && depth < 20; depth++) {
            int code = switch (current) {
                case SMTPAddressFailedException refused -> refused.getReturnCode();
                case SMTPSenderFailedException refused -> refused.getReturnCode();
                case SMTPSendFailedException refused -> refused.getReturnCode();
                default -> 0;
            };
            if (code >= 400) {
                return code;
            }
            current = current.getCause();
        }
        return 0;
    }
}
