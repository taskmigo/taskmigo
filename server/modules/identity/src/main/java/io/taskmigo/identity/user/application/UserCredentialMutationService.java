package io.taskmigo.identity.user.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Internal transaction boundary for rotating an already validated, encoded User credential.
/// The caller must authorize the target and verify the password or challenge before invoking this boundary.
/// The published credential service owns target and revision validation.
@Transactional
public class UserCredentialMutationService {

    private final UserCommandService users;
    private final UserSessionStore sessions;
    private final AuditRecorder audits;

    public UserCredentialMutationService(UserCommandService users, UserSessionStore sessions, AuditRecorder audits) {
        this.users = users;
        this.sessions = sessions;
        this.audits = audits;
    }

    /// Replaces the credential only if the previously validated revision still matches under the User row lock.
    /// The successful replacement, session revocation and required audit participate in the same transaction.
    public void replace(UUID userId, long expectedRevision, String encodedPassword, boolean changeRequired) {
        var user = this.users
            .findByIdForUpdate(userId)
            .filter(candidate -> candidate.status() == UserStatus.ACTIVE && !candidate.username().system())
            .orElseThrow(() -> new UserException(UserException.Type.NOT_FOUND, "User not found"));
        var previous = user.credential();
        if (previous.revision() != expectedRevision) {
            throw new UserException(UserException.Type.CONFLICT, "Credential changed; start again");
        }
        user.replaceCredential(encodedPassword, changeRequired);
        this.users.save(user);
        this.sessions.revoke(userId, user.username().value());

        List<AuditChange> changes = new ArrayList<>();
        changes.add(AuditChange.sensitive("passwordHash"));
        if (previous.changeRequired() != changeRequired) {
            changes.add(AuditChange.visible("passwordChangeRequired", previous.changeRequired(), changeRequired));
        }
        this.audits.record("user", userId, AuditOperation.UPDATE, () -> changes);
    }
}
