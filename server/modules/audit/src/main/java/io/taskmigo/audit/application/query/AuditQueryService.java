package io.taskmigo.audit.application.query;

import io.taskmigo.audit.model.AuditLog;
import io.taskmigo.foundation.OffsetPage;

/// Queries immutable audit records.
public interface AuditQueryService {
    /// Returns one newest-first page for a supported entity type.
    ///
    /// @param entityType entity type route value
    /// @param page one-based page number
    /// @param pageSize requested page size
    /// @return matching audit records
    OffsetPage<AuditLog> list(String entityType, int page, int pageSize);

    /// Returns one newest-first page of events for a single audited entity.
    ///
    /// The caller must authorize access to that entity before calling; this method applies no permission check.
    ///
    /// @param entityType supported entity type route value
    /// @param entityId identity of the audited entity
    /// @param page one-based page number
    /// @param pageSize requested page size
    /// @return matching audit records
    OffsetPage<AuditLog> listForEntity(String entityType, String entityId, int page, int pageSize);
}
