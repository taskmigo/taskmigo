package io.taskmigo.email.server.application.api;

import io.taskmigo.email.EmailTransport;
import org.jspecify.annotations.Nullable;

/// What a person saves.
///
/// @param version the version that the person read
/// @param username blank turns authentication off and removes the stored password
/// @param password blank keeps the stored password, which is possible only for the same server, port, user and transport
public record MailServerChange(
    long version,
    String host,
    int port,
    EmailTransport transport,
    String senderName,
    String senderAddress,
    @Nullable String replyTo,
    @Nullable String username,
    @Nullable String password
) {
    @Override
    public String toString() {
        return "MailServerChange[redacted]";
    }
}
