package io.taskmigo.identity.affiliation.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AccessScopeAudit;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.identity.affiliation.domain.AffiliationPeriod;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Records each added, changed or removed record in the history of its User.
final class AffiliationAudit {

    private AffiliationAudit() {}

    static void record(
        AuditRecorder audits,
        Affiliation affiliation,
        @Nullable AffiliationPeriod before,
        @Nullable AffiliationPeriod after
    ) {
        String field = "affiliation." + affiliation.type().name().toLowerCase(Locale.ROOT);
        audits.record("user", affiliation.userId(), AuditOperation.UPDATE, () ->
            AccessScopeAudit.with(scopeOf(affiliation), List.of(AuditChange.visible(field, days(before), days(after))))
        );
    }

    private static AccessScope scopeOf(Affiliation affiliation) {
        UUID projectId = affiliation.projectId();
        return projectId == null
            ? AccessScope.organization(affiliation.organizationId())
            : AccessScope.project(projectId);
    }

    private static @Nullable String days(@Nullable AffiliationPeriod period) {
        if (period == null) {
            return null;
        }
        return period.start() + " to " + (period.end() == null ? "no end" : period.end().toString());
    }
}
