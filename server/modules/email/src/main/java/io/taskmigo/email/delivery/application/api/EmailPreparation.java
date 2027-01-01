package io.taskmigo.email.delivery.application.api;

/// What a handler prepares for one attempt.
public sealed interface EmailPreparation {
    /// The mail to send. It is held in memory only.
    record Ready(String recipient, String subject, String text) implements EmailPreparation {
        @Override
        public String toString() {
            return "Ready[redacted]";
        }
    }

    /// The feature no longer wants the mail sent. The delivery is cancelled with this reason.
    record Refused(String reason) implements EmailPreparation {}
}
