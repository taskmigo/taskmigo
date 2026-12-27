package io.taskmigo.authorization.core;

import io.taskmigo.audit.model.AuditChange;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/// Names the access scope in the audit of a change of access.
///
/// A change without the name happened in the Instance.
public final class AccessScopeAudit {

    private AccessScopeAudit() {}

    /// Returns the changes together with the access scope in which they happened.
    public static List<AuditChange> with(AccessScope accessScope, List<AuditChange> changes) {
        if (accessScope.isInstance()) {
            return List.copyOf(changes);
        }
        String name = accessScope.type().name().toLowerCase(Locale.ROOT) + ":" + accessScope.id();
        List<AuditChange> result = new ArrayList<>(changes);
        result.addFirst(AuditChange.visible("accessScope", name, name));
        return List.copyOf(result);
    }
}
