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
    private final BuiltInAppLoader appPackages;
    private final AppProvisioningService apps;

    ReconciliationExecutor(
        IdentityAccessDefinitionLoader identityAccessDefinitions,
        IdentityAccessReconciler identityAccess,
        OAuthClientDefinitionLoader oauthDefinitions,
        OAuthClientReconciler oauth,
        BuiltInAppLoader appPackages,
        AppProvisioningService apps
    ) {
        this.identityAccessDefinitions = identityAccessDefinitions;
        this.identityAccess = identityAccess;
        this.oauthDefinitions = oauthDefinitions;
        this.oauth = oauth;
        this.appPackages = appPackages;
        this.apps = apps;
    }

    public void reconcile() {
        var identityDefinition = this.identityAccessDefinitions.load();
        var oauthDefinition = this.oauthDefinitions.load();
        var packages = this.appPackages.load();
        this.identityAccess.validate(identityDefinition);
        this.oauth.validate(oauthDefinition);
        this.apps.validate(packages);

        this.identityAccess.reconcile(identityDefinition);
        this.oauth.reconcile(oauthDefinition);
        this.apps.reconcile(packages);
    }
}
