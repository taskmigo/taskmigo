package io.taskmigo.web.api.v0.testing;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/// Sets up the access rules of the default Organization, which the installation does and the general web fixture does not.
public final class DefaultOrganizationAccess {

    private DefaultOrganizationAccess() {}

    /// Returns the User who administers the default Organization and has nothing else.
    public static UUID setUp(AccessScopeProvisioningService provisioning, TaskmigoApiClient api) {
        UUID administrator = api
            .users()
            .create(
                new CreateUserRequest(
                    "administrator-" + UUID.randomUUID(),
                    Set.of(),
                    "Some",
                    "Administrator",
                    List.of(),
                    List.of()
                )
            );
        AuditContexts.run(
            AuditContext.system("test", AuditExecutor.test("web-test"), AuditCause.test("default-organization")),
            () -> provisioning.setUp(DefaultOrganization.ID, null, List.of(administrator))
        );
        return administrator;
    }
}
