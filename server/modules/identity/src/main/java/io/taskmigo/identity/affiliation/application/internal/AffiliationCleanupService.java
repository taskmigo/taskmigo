package io.taskmigo.identity.affiliation.application.internal;

import java.util.UUID;

/// Ends what every Organization records about a User who is deleted.
public interface AffiliationCleanupService {
    /// Ends the current records today and removes those that have not started.
    void endAllForUser(UUID userId);
}
