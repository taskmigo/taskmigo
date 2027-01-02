package io.taskmigo.identity.user.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.identity.user.application.api.UserErasureListener;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.application.internal.UserTombstoneService;
import io.taskmigo.identity.user.domain.User;
import java.time.Instant;
import java.util.List;
import java.util.function.Supplier;

/// Permanently removes User PII, settings and access data while preserving the stable tombstone row and audit history.
public final class DefaultUserTombstoneService implements UserTombstoneService {

    private static final String ENTITY_TYPE = "user";

    private final UserCommandService users;
    private final UserAccessRevocationService access;
    private final UserSettingsRepository settings;
    private final UserAuditScrubber auditScrubber;
    private final AuditRecorder audits;
    private final Supplier<List<UserErasureListener>> erasures;

    public DefaultUserTombstoneService(
        UserCommandService users,
        UserAccessRevocationService access,
        UserSettingsRepository settings,
        UserAuditScrubber auditScrubber,
        AuditRecorder audits,
        Supplier<List<UserErasureListener>> erasures
    ) {
        this.users = users;
        this.access = access;
        this.settings = settings;
        this.auditScrubber = auditScrubber;
        this.audits = audits;
        this.erasures = erasures;
    }

    @Override
    public void tombstone(User target, Instant tombstonedAt) {
        String beforeStatus = target.status().name();
        this.access.revoke(target);
        target.tombstone(tombstonedAt);
        this.users.save(target);
        this.settings.delete(target.id());
        // Before the audit history is scrubbed, so that what the listeners record is scrubbed with it.
        this.erasures.get().forEach(erasure -> erasure.erase(target.id()));

        List<AuditChange> changes = List.of(
            AuditChange.sensitive("username"),
            AuditChange.sensitive("firstName"),
            AuditChange.sensitive("lastName"),
            AuditChange.sensitive("emails"),
            AuditChange.sensitive("passwordHash"),
            AuditChange.sensitive("roleIds"),
            AuditChange.sensitive("statementIds"),
            AuditChange.sensitive("groupIds"),
            AuditChange.sensitive("sessions"),
            AuditChange.visible("status", beforeStatus, "TOMBSTONE"),
            AuditChange.visible("tombstonedAt", null, tombstonedAt)
        );

        this.audits.record(ENTITY_TYPE, target.id(), AuditOperation.DELETE, () -> changes);
        this.auditScrubber.scrub(target.id());
    }
}
