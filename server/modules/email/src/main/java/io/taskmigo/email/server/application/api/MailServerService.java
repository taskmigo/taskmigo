package io.taskmigo.email.server.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import java.util.function.Supplier;

/// Reads and changes the mail server of the Instance.
public interface MailServerService {
    /// Reads the configuration, which the caller's Object Authorization must allow.
    MailServerSettings read(ObjectAuthorizationPredicate<MailServerObject> authorization);

    /// Whether Object Authorization lets the caller act on the configuration, which hides what the caller cannot do.
    boolean permits(ObjectAuthorizationPredicate<MailServerObject> authorization);

    /// Saves the configuration and cancels a test that still waits.
    ///
    /// @param recheck decides again, under the locks of the change, whether the actor may still make it
    MailServerSettings save(MailServerChange change, Supplier<ObjectAuthorizationPredicate<MailServerObject>> recheck);

    /// Removes the configuration and cancels a test that still waits.
    MailServerSettings remove(long version, Supplier<ObjectAuthorizationPredicate<MailServerObject>> recheck);
}
