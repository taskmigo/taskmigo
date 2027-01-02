package io.taskmigo.worker.email;

import io.taskmigo.email.EmailReasons;
import io.taskmigo.email.delivery.application.api.EmailSendResult;
import java.io.IOException;
import java.security.cert.CertificateException;
import java.util.ArrayList;
import java.util.List;
import javax.net.ssl.SSLPeerUnverifiedException;
import org.jspecify.annotations.Nullable;

/// Decides what a failed conversation means. A delivery is tried again only when it is certain that the server did not
/// accept the message and the cause can pass by itself.
final class SmtpFailureClassifier {

    private SmtpFailureClassifier() {}

    /// @param stage how far the conversation got
    /// @param replyCode the reply that refused the step, or 0 when the server gave none
    /// @param greetingRefused whether the server refused EHLO with a permanent reply
    /// @param failure what was thrown
    static EmailSendResult classify(SmtpStage stage, int replyCode, boolean greetingRefused, Throwable failure) {
        boolean temporaryReply = replyCode >= 400 && replyCode < 500;
        boolean permanentReply = replyCode >= 500 && replyCode < 600;
        if (stage == SmtpStage.DATA) {
            if (temporaryReply) {
                return new EmailSendResult.Temporary(EmailReasons.TEMPORARY_SERVER_ERROR);
            }
            return permanentReply
                ? new EmailSendResult.Permanent(EmailReasons.MESSAGE_REJECTED)
                : new EmailSendResult.Interrupted();
        }
        if (isCertificateProblem(failure)) {
            return new EmailSendResult.Permanent(EmailReasons.CERTIFICATE_INVALID);
        }
        if (temporaryReply) {
            return new EmailSendResult.Temporary(EmailReasons.TEMPORARY_SERVER_ERROR);
        }
        // The library answers -1 when the server closed the connection instead of replying.
        if (replyCode == -1) {
            return new EmailSendResult.Temporary(EmailReasons.CONNECTION_FAILED);
        }
        if (greetingRefused) {
            return new EmailSendResult.Permanent(EmailReasons.SERVER_REFUSED);
        }
        if (permanentReply) {
            return new EmailSendResult.Permanent(refusal(stage));
        }
        if (causes(failure).stream().anyMatch(IOException.class::isInstance)) {
            return new EmailSendResult.Temporary(EmailReasons.CONNECTION_FAILED);
        }
        return new EmailSendResult.Permanent(EmailReasons.PROCESSING_ERROR);
    }

    /// The reason of a permanent reply that refused the step of the stage.
    private static String refusal(SmtpStage stage) {
        return switch (stage) {
            case CONNECT, EHLO, STARTTLS -> EmailReasons.SERVER_REFUSED;
            case AUTHENTICATION -> EmailReasons.AUTHENTICATION_FAILED;
            case SENDER -> EmailReasons.SENDER_REFUSED;
            case RECIPIENT -> EmailReasons.RECIPIENT_REFUSED;
            case DATA -> EmailReasons.MESSAGE_REJECTED;
        };
    }

    private static boolean isCertificateProblem(Throwable failure) {
        return causes(failure)
            .stream()
            .anyMatch(
                cause ->
                    cause instanceof CertificateException ||
                    cause instanceof SSLPeerUnverifiedException ||
                    // Angus reports a host name that does not match with a plain IOException.
                    (cause instanceof IOException && isIdentityMessage(cause.getMessage()))
            );
    }

    private static boolean isIdentityMessage(@Nullable String message) {
        return (
            message != null &&
            (message.startsWith("Can't verify identity") || message.startsWith("Server is not trusted"))
        );
    }

    private static List<Throwable> causes(Throwable failure) {
        List<Throwable> causes = new ArrayList<>();
        for (Throwable cause = failure; cause != null && causes.size() < 20; cause = cause.getCause()) {
            causes.add(cause);
        }
        return causes;
    }
}
