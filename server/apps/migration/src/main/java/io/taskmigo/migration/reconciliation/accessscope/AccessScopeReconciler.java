package io.taskmigo.migration.reconciliation.accessscope;

import io.taskmigo.authorization.provisioning.application.api.ScopeAccessProvisioningService;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.provisioning.application.api.OrganizationProvisioningService;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

/// Reconciles access scopes after the Organizations, Users and Statements that they need exist.
@Component
public final class AccessScopeReconciler {

    /// Administers the default Organization of a new installation. A manager may take that away again.
    private static final String FIRST_ADMINISTRATOR = "admin";

    private final OrganizationProvisioningService organizations;
    private final UserService users;
    private final AccessScopeProvisioningService accessScopes;
    private final ScopeAccessProvisioningService access;

    AccessScopeReconciler(
        OrganizationProvisioningService organizations,
        UserService users,
        AccessScopeProvisioningService accessScopes,
        ScopeAccessProvisioningService access
    ) {
        this.organizations = organizations;
        this.users = users;
        this.accessScopes = accessScopes;
        this.access = access;
    }

    /// Grants nothing in an access scope that is set up already.
    public void reconcile() {
        OrganizationInfo organization = this.organizations.ensureDefaultOrganization();
        List<UUID> administrators = this.users.findByUsername(FIRST_ADMINISTRATOR).map(UserInfo::id).stream().toList();
        this.accessScopes.setUp(organization.id(), null, administrators);
        this.access.restoreAll();
    }
}
