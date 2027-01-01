package io.taskmigo.identity.user.application.api;

import java.util.UUID;

/// Lets another module lock a User's row before it locks records of its own, so that every transaction locks in the
/// same order.
public interface UserLockService {
    /// Locks the row until the caller's transaction ends.
    /// A User who does not exist leaves nothing to lock.
    void lock(UUID userId);
}
