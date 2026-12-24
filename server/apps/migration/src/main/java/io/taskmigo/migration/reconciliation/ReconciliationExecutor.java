package io.taskmigo.migration.reconciliation;

import io.taskmigo.app.application.api.AppProvisioningService;
import io.taskmigo.migration.reconciliation.app.BuiltInAppLoader;
import io.taskmigo.migration.reconciliation.identityaccess.IdentityAccessDefinitionLoader;
import io.taskmigo.migration.reconciliation.identityaccess.IdentityAccessReconciler;
import io.taskmigo.migration.reconciliation.oauth.OAuthClientDefinitionLoader;
import io.taskmigo.migration.reconciliation.oauth.OAuthClientReconciler;
import org.springframework.stereotype.Component;

/// Declares the managed resource dependency order and validates all definitions before mutation.
@Component
public final class ReconciliationExecutor {

    private final IdentityAccessDefinitionLoader identityAccessDefinitions;
    private final IdentityAccessReconciler identityAccess;
    private final OAuthClientDefinitionLoader oauthDefinitions;
    private final OAuthClientReconciler oauth;
    private final BuiltInAppLoader appManifests;
    private final AppProvisioningService apps;

    ReconciliationExecutor(
        IdentityAccessDefinitionLoader identityAccessDefinitions,
        IdentityAccessReconciler identityAccess,
        OAuthClientDefinitionLoader oauthDefinitions,
        OAuthClientReconciler oauth,
        BuiltInAppLoader appManifests,
        AppProvisioningService apps
    ) {
        this.identityAccessDefinitions = identityAccessDefinitions;
        this.identityAccess = identityAccess;
        this.oauthDefinitions = oauthDefinitions;
        this.oauth = oauth;
        this.appManifests = appManifests;
        this.apps = apps;
    }

    public void reconcile() {
        var identityDefinition = this.identityAccessDefinitions.load();
        var oauthDefinition = this.oauthDefinitions.load();
        var manifests = this.appManifests.load();
        this.identityAccess.validate(identityDefinition);
        this.oauth.validate(oauthDefinition);
        this.apps.validate(manifests);

        this.identityAccess.reconcile(identityDefinition);
        this.oauth.reconcile(oauthDefinition);
        this.apps.reconcile(manifests);
    }
}
