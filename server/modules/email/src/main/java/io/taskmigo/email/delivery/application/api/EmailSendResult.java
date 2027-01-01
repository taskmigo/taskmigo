package io.taskmigo.email.delivery.application.api;

/// What one attempt learned from the mail server.
public sealed interface EmailSendResult {
    /// The server accepted the message.
    record Accepted() implements EmailSendResult {}

    /// The server certainly did not accept the message, and the cause can pass by itself.
    record Temporary(String reason) implements EmailSendResult {}

    /// The server certainly did not accept the message, and it will not by itself.
    record Permanent(String reason) implements EmailSendResult {}

    /// Nobody knows whether the server accepted the message, so it is never sent again.
    record Interrupted() implements EmailSendResult {}
}
