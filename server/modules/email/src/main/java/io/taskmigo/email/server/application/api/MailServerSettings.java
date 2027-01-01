package io.taskmigo.email.server.application.api;

import io.taskmigo.email.EmailTransport;
import org.jspecify.annotations.Nullable;

/// What a person reads about the Instance mail server. The password is never part of it.
///
/// @param passwordUsable whether the key of the stored password is still supplied
public record MailServerSettings(
    long version,
    @Nullable String host,
    @Nullable Integer port,
    @Nullable EmailTransport transport,
    @Nullable String senderName,
    @Nullable String senderAddress,
    @Nullable String replyTo,
    @Nullable String username,
    boolean passwordSet,
    boolean passwordUsable
) {
    public boolean configured() {
        return this.host != null;
    }
}
