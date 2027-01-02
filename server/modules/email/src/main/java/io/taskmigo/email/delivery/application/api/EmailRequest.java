package io.taskmigo.email.delivery.application.api;

import io.taskmigo.email.EmailCategory;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Asks for one email to one recipient. No content is stored: the handler of the template prepares it at each attempt.
///
/// @param recipientAddress an address that a person typed, for a mail that has no recipient User
/// @param language `en`, `vi` or `ja`, resolved by the caller
/// @param notAfter the latest time at which an attempt may start
/// @param configurationVersion the mail server version the request was made against, when the handler compares it
public record EmailRequest(
    String template,
    EmailCategory category,
    @Nullable UUID recipientUserId,
    @Nullable String recipientAddress,
    @Nullable UUID requesterId,
    String language,
    Instant notAfter,
    @Nullable Long configurationVersion
) {
    @Override
    public String toString() {
        return "EmailRequest[" + this.template + "]";
    }
}
