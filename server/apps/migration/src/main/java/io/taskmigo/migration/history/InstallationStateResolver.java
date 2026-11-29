package io.taskmigo.migration.history;

import io.taskmigo.audit.application.query.AuditQueryService;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningEvidence;
import io.taskmigo.identity.provisioning.application.api.IdentityProvisioningEvidence;
import io.taskmigo.identity.user.SystemUser;
import io.taskmigo.identity.user.application.api.UserService;
import org.springframework.stereotype.Component;

/// Resolves the lifecycle before any reconciliation writes.
/// The protected account and legacy provisioning evidence are only consulted when no marker exists.
@Component
public final class InstallationStateResolver {

    private final MigrationHistoryStore history;
    private final UserService users;
    private final AuditQueryService audits;
    private final IdentityProvisioningEvidence identity;
    private final AuthorizationProvisioningEvidence authorization;

    InstallationStateResolver(
        MigrationHistoryStore history,
        UserService users,
        AuditQueryService audits,
        IdentityProvisioningEvidence identity,
        AuthorizationProvisioningEvidence authorization
    ) {
        this.history = history;
        this.users = users;
        this.audits = audits;
        this.identity = identity;
        this.authorization = authorization;
    }

    public State resolve() {
        if (this.history.isInstalled()) {
            return State.EXISTING;
        }

        var systemUser = this.users.findForAuthentication(SystemUser.USERNAME);
        if (systemUser.isPresent()) {
            if (!systemUser.orElseThrow().active()) {
                throw new IllegalStateException("Cannot resolve installation state: legacy System User is inactive");
            }
            return State.EXISTING;
        }

        if (this.hasLegacyEvidence()) {
            throw new IllegalStateException(
                "Cannot resolve installation state: prior provisioning without a System User"
            );
        }

        return State.FRESH;
    }

    private boolean hasLegacyEvidence() {
        return (
            this.history.hasHistory() ||
            this.audits.list("user", 1, 1).totalItems() > 0 ||
            this.identity.hasPersistedResources() ||
            this.authorization.hasPersistedResources()
        );
    }

    public enum State {
        FRESH,
        EXISTING,
    }
}
