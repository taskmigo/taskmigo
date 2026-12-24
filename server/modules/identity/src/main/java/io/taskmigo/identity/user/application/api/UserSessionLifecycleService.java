package io.taskmigo.identity.user.application.api;

import java.util.UUID;

/// Serializes normal User-owned authentication writes against deletion and credential replacement.
public interface UserSessionLifecycleService {
    /// Runs an authentication write only if the active User's credential revision still matches under the row lock.
    /// @return whether the current credential permits normal authentication and the callback ran
    boolean runIfCredentialCurrent(UUID userId, long credentialRevision, Runnable write);
}
