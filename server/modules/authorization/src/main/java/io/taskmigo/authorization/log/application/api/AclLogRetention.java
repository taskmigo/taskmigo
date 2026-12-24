package io.taskmigo.authorization.log.application.api;

import java.time.Instant;

/// Removes old entries of the ACL log.
public interface AclLogRetention {
    /// Deletes every entry of a request that happened before the cutoff.
    void deleteBefore(Instant cutoff);
}
