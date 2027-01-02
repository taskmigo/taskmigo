package io.taskmigo.email.testsend.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.email.server.application.api.MailServerObject;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

/// Sends a test email with the saved mail server.
public interface EmailTestService {
    String TEMPLATE = "email.test";

    Optional<LastTest> last(ObjectAuthorizationPredicate<MailServerObject> authorization);

    /// Accepts a test and cancels one that still waits. A refused request stores nothing.
    ///
    /// @param version the mail server version that the caller read
    /// @param language `en`, `vi` or `ja`
    /// @param recheck decides again, under the locks of the request, whether the actor may send a test
    LastTest send(
        UUID actorId,
        long version,
        String address,
        String language,
        Supplier<ObjectAuthorizationPredicate<MailServerObject>> recheck
    );
}
