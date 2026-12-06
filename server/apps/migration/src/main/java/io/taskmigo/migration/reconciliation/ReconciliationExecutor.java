package io.taskmigo.migration.reconciliation;

import io.taskmigo.migration.reconciliation.identityaccess.IdentityAccessDefinitionLoader;
import io.taskmigo.migration.reconciliation.identityaccess.IdentityAccessReconciler;
import io.taskmigo.migration.reconciliation.oauth.OAuthClientDefinitionLoader;
import io.taskmigo.migration.reconciliation.oauth.OAuthClientReconciler;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/// Declares the managed resource dependency order and validates all definitions before mutation.
@Component
public final class ReconciliationExecutor {

    private final IdentityAccessDefinitionLoader identityAccessDefinitions;
    private final IdentityAccessReconciler identityAccess;
    private final OAuthClientDefinitionLoader oauthDefinitions;
    private final OAuthClientReconciler oauth;

    ReconciliationExecutor(
        IdentityAccessDefinitionLoader identityAccessDefinitions,
        IdentityAccessReconciler identityAccess,
        OAuthClientDefinitionLoader oauthDefinitions,
        OAuthClientReconciler oauth
    ) {
        this.identityAccessDefinitions = identityAccessDefinitions;
        this.identityAccess = identityAccess;
        this.oauthDefinitions = oauthDefinitions;
        this.oauth = oauth;
    }

    /// Returns the System User ID only when created during this transaction attempt.
    public Optional<UUID> reconcile() {
        var identityDefinition = this.identityAccessDefinitions.load();
        var oauthDefinition = this.oauthDefinitions.load();
        this.identityAccess.validate(identityDefinition);
        this.oauth.validate(oauthDefinition);

        var createdSystemUser = this.identityAccess.reconcile(identityDefinition);
        this.oauth.reconcile(oauthDefinition);
        return createdSystemUser;
    }
}
