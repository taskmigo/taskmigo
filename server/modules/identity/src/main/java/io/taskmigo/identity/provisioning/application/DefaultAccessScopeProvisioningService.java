package io.taskmigo.identity.provisioning.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScopeAudit;
import io.taskmigo.authorization.provisioning.application.api.ScopeAccessProvisioningService;
import io.taskmigo.authorization.provisioning.application.api.ScopeAccessProvisioningService.ScopeAccess;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.provisioning.IdentityProvisioningException;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.domain.User;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Joins the managed access rules of an access scope with the Users who administer it.
@Transactional
public class DefaultAccessScopeProvisioningService implements AccessScopeProvisioningService {

    private final ScopeAccessProvisioningService access;
    private final UserCommandService users;
    private final SubjectGrantAssignmentService grants;
    private final AuditRecorder audits;

    public DefaultAccessScopeProvisioningService(
        ScopeAccessProvisioningService access,
        UserCommandService users,
        SubjectGrantAssignmentService grants,
        AuditRecorder audits
    ) {
        this.access = access;
        this.users = users;
        this.grants = grants;
        this.audits = audits;
    }

    @Override
    public void setUp(UUID organizationId, @Nullable UUID projectId, Collection<UUID> administratorIds) {
        ScopeAccess scope = this.access.setUp(organizationId, projectId);
        if (!scope.created()) {
            return;
        }
        if (administratorIds.isEmpty()) {
            throw new IdentityProvisioningException("An access scope needs at least one administrator");
        }
        // The same order in every transaction, because each User is locked until its end.
        for (UUID userId : new TreeSet<>(administratorIds)) {
            this.requireEligible(userId);
            Set<UUID> roleIds = Set.of(scope.administratorRoleId());
            this.grants.setRoles(scope.accessScope(), IdentitySubjects.user(userId), roleIds);
            this.audits.record("user", userId, AuditOperation.UPDATE, () ->
                AccessScopeAudit.with(
                    scope.accessScope(),
                    List.of(AuditChange.visible("roleIds", List.of(), List.of(scope.administratorRoleId().toString())))
                )
            );
        }
    }

    private void requireEligible(UUID userId) {
        if (this.users.findByIdForUpdate(userId).filter(User::mayReceiveScopedGrants).isEmpty()) {
            throw new IdentityProvisioningException("The administrator of an access scope must be an ACTIVE User");
        }
    }
}
