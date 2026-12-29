package io.taskmigo;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import io.taskmigo.identity.provisioning.application.api.IdentityProvisioningService;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.ClientAuthenticationMethod;
import org.springframework.security.oauth2.server.authorization.client.JdbcRegisteredClientRepository;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;
import org.springframework.security.oauth2.server.authorization.settings.ClientSettings;

@TestConfiguration(proxyBeanMethods = false)
public class WebDatabaseTestConfiguration {

    @Bean
    ApplicationRunner persistedRuntimeStateFixture(
        IdentityProvisioningService identity,
        AuthorizationProvisioningService authorization,
        GroupProvisioningService groups,
        JdbcRegisteredClientRepository clients
    ) {
        AuditContext context = AuditContext.system(
            "integration-fixture",
            AuditExecutor.test("web-test"),
            AuditCause.test("bootstrap")
        );
        return arguments ->
            AuditContexts.run(context, () -> populateFixtures(identity, authorization, groups, clients));
    }

    /// Initializes the entire test fixture under the caller's trusted audit context.
    private static void populateFixtures(
        IdentityProvisioningService identity,
        AuthorizationProvisioningService authorization,
        GroupProvisioningService groups,
        JdbcRegisteredClientRepository clients
    ) {
        // Every User joins the installed Global Group, so it must exist before the first one.
        groups.reconcileGroup("global", "Global", "Default group assigned to all new users automatically.", List.of());
        UUID fullAccess = authorization
            .reconcileStatement(
                AccessScope.INSTANCE,
                new StatementDefinition(
                    "system_operator_request_all",
                    "Allows the system administrator to access the versioned API.",
                    Effect.ALLOW,
                    Scope.REQUEST,
                    "*",
                    "/api/v.*/.*",
                    "return true;",
                    Applicability.ALL
                )
            )
            .id();
        UUID delegation = authorization
            .reconcileStatement(
                AccessScope.INSTANCE,
                new StatementDefinition(
                    "system_operator_delegation",
                    "Allows the system administrator to give every access.",
                    Effect.ALLOW,
                    Scope.DELEGATION,
                    "*",
                    "/api/v.*/.*",
                    "return true;",
                    Applicability.ALL
                )
            )
            .id();
        UUID usersAccess = objectStatement(authorization, "system_users_full_access", "/api/v0/users");
        UUID userReadAccess = objectStatement(
            authorization,
            "system_user_read_full_access",
            "GET",
            "/api/v0/users/.*",
            "true"
        );
        UUID rolesAccess = objectStatement(authorization, "system_roles_full_access", "/api/v0/roles");
        UUID groupsAccess = objectStatement(authorization, "system_groups_full_access", "/api/v0/groups");
        UUID statementsAccess = objectStatement(authorization, "system_statements_full_access", "/api/v0/statements");
        UUID auditAccess = objectStatement(authorization, "system_audit_full_access", "/api/v0/audit/.*");
        UUID ticketListAccess = objectStatement(
            authorization,
            "system_tickets_list_full_access",
            "GET",
            "/api/v0/tickets",
            "true",
            Applicability.ALL
        );
        UUID ticketReadAccess = objectStatement(
            authorization,
            "system_tickets_read_full_access",
            "GET",
            "/api/v0/tickets/.*",
            "true",
            Applicability.ALL
        );
        UUID ticketUpdateAccess = objectStatement(
            authorization,
            "system_tickets_update_full_access",
            "PATCH",
            "/api/v0/tickets/.*",
            "true",
            Applicability.ALL
        );
        UUID userDelete = objectStatement(
            authorization,
            "system_user_delete",
            "DELETE",
            "/api/v0/users/.*",
            "object.retainedAt == null && object.username != \"system\""
        );
        UUID userUpdate = objectStatement(
            authorization,
            "system_user_update",
            "PATCH",
            "/api/v0/users/.*",
            "object.retainedAt == null && object.username != \"system\""
        );
        UUID userPassword = objectStatement(
            authorization,
            "system_user_password",
            "POST",
            "/api/v0/users/[^/]+/password",
            "object.id != principal.id && object.username != \"system\" && object.status == \"ACTIVE\""
        );
        UUID roleAccess = objectStatement(authorization, "system_role_full_access", "*", "/api/v0/roles/[^/]+", "true");
        UUID groupAccess = objectStatement(
            authorization,
            "system_group_full_access",
            "*",
            "/api/v0/groups/[^/]+",
            "true"
        );
        UUID roleId = authorization
            .reconcileRole(
                AccessScope.INSTANCE,
                "system-operator",
                "System Operator",
                "Highest-privilege integration-test role.",
                List.of(
                    fullAccess,
                    delegation,
                    usersAccess,
                    userReadAccess,
                    rolesAccess,
                    groupsAccess,
                    statementsAccess,
                    auditAccess,
                    ticketListAccess,
                    ticketReadAccess,
                    ticketUpdateAccess,
                    userDelete,
                    userUpdate,
                    userPassword,
                    roleAccess,
                    groupAccess
                )
            )
            .id();
        identity.reconcileUser(
            "system",
            "{noop}integration-password",
            List.of(),
            "System",
            "User",
            List.of(roleId),
            List.of()
        );
        if (clients.findByClientId("browser") == null) {
            clients.save(
                RegisteredClient.withId("browser")
                    .clientId("browser")
                    .clientSecret("{noop}integration-secret")
                    .clientName("Taskmigo browser test client")
                    .clientAuthenticationMethod(ClientAuthenticationMethod.CLIENT_SECRET_BASIC)
                    .authorizationGrantType(AuthorizationGrantType.CLIENT_CREDENTIALS)
                    .clientSettings(
                        ClientSettings.builder()
                            .requireProofKey(false)
                            .requireAuthorizationConsent(false)
                            .setting("taskmigo.oauth-client.ownership", "internal")
                            .setting("taskmigo.internal-client.managed", "v1")
                            .build()
                    )
                    .build()
            );
        }
    }

    private static UUID objectStatement(AuthorizationProvisioningService authorization, String code, String path) {
        return objectStatement(authorization, code, "GET", path, "true");
    }

    private static UUID objectStatement(
        AuthorizationProvisioningService authorization,
        String code,
        String method,
        String path,
        String policy
    ) {
        return objectStatement(authorization, code, method, path, policy, Applicability.exact(AccessScope.INSTANCE));
    }

    private static UUID objectStatement(
        AuthorizationProvisioningService authorization,
        String code,
        String method,
        String path,
        String policy,
        Applicability applicability
    ) {
        return authorization
            .reconcileStatement(
                AccessScope.INSTANCE,
                new StatementDefinition(
                    code,
                    "Allows the system administrator to access matching objects.",
                    Effect.ALLOW,
                    Scope.OBJECT,
                    method,
                    path,
                    policy,
                    applicability
                )
            )
            .id();
    }
}
