package io.taskmigo.authorization.log.application;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/// Persists the ACL log.
public interface AclLogStore {
    /// Writes all entries or none.
    void save(List<AclLogEntry> entries);

    void deleteBefore(Instant cutoff);

    void forgetUser(UUID userId);
}
