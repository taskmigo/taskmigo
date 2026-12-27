package io.taskmigo.audit.application.privacy;

import java.util.Set;
import java.util.UUID;

/// Scrubs purgeable User PII from historical audit records without deleting history.
public interface AuditPrivacyService {
    void scrubUser(UUID userId);

    /// Removes the values of these fields from the history of one entity, which keeps the fact that they changed.
    void scrubFields(String entityType, String entityId, Set<String> fields);
}
