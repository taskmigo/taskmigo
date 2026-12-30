package io.taskmigo.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doReturn;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.StatementTargetPathMatcher;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.authorization.subject.application.api.SubjectRoleQueryService;
import io.taskmigo.authorization.ui.UiResourcePattern;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import io.taskmigo.identity.provisioning.application.api.IdentityProvisioningService;
import io.taskmigo.identity.user.SystemUser;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.migration.reconciliation.identityaccess.IdentityAccessDefinition;
import io.taskmigo.migration.reconciliation.identityaccess.IdentityAccessDefinitionLoader;
import io.taskmigo.migration.reconciliation.oauth.OAuthClientDefinition;
import io.taskmigo.migration.reconciliation.oauth.OAuthClientDefinitionLoader;
import io.taskmigo.organization.provisioning.application.api.OrganizationProvisioningService;
import io.taskmigo.testing.postgres.PostgresDatabaseReset;
import io.taskmigo.testing.postgres.ResettablePostgresTest;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.flywaydb.core.Flyway;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.security.oauth2.server.authorization.autoconfigure.servlet.OAuth2AuthorizationServerProperties.Client;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.ClientAuthenticationMethod;
import org.springframework.security.oauth2.core.oidc.OidcScopes;
import org.springframework.security.oauth2.server.authorization.client.JdbcRegisteredClientRepository;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;
import org.springframework.test.context.TestConstructor;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

@ResettablePostgresTest
@SpringBootTest(
    properties = {
        "TM_SYSTEM_PASSWORD=integration-password",
        "TM_BROWSER_CLIENT_SECRET=browser-integration-secret",
        "TM_BROWSER_HOST_NAME=http://localhost:3000",
        "TM_BROWSER_AUTHENTICATION_ENABLED=true",
    }
)
@MockitoSpyBean(types = { IdentityAccessDefinitionLoader.class, OAuthClientDefinitionLoader.class })
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/installation")
@Tag("feature/organizations")
@Tag("feature/ticket-fields")
@Tag("feature/ticket-types")
@Tag("feature/tickets")
class MigrationIntegrationTest {

    private final PostgresDatabaseReset database;
    private final Flyway flyway;
    private final JdbcRegisteredClientRepository clients;
    private final MigrationPipeline migration;
    private final IdentityAccessDefinitionLoader identityDefinitions;
    private final OAuthClientDefinitionLoader oauthDefinitions;
    private final PasswordEncoder passwordEncoder;
    private final UserService users;
    private final RoleService roles;
    private final StatementService statements;
    private final AuthorizationProvisioningService authorizationProvisioning;
    private final IdentityProvisioningService identityProvisioning;
    private final GroupProvisioningService groups;
    private final GroupService runtimeGroups;
    private final SubjectRoleQueryService effectiveRoles;
    private final OrganizationProvisioningService organizations;
    private final JdbcTemplate jdbc;

    MigrationIntegrationTest(
        PostgresDatabaseReset database,
        Flyway flyway,
        JdbcRegisteredClientRepository clients,
        MigrationPipeline migration,
        IdentityAccessDefinitionLoader identityDefinitions,
        OAuthClientDefinitionLoader oauthDefinitions,
        PasswordEncoder passwordEncoder,
        UserService users,
        RoleService roles,
        StatementService statements,
        AuthorizationProvisioningService authorizationProvisioning,
        IdentityProvisioningService identityProvisioning,
        GroupProvisioningService groups,
        GroupService runtimeGroups,
        SubjectRoleQueryService effectiveRoles,
        OrganizationProvisioningService organizations,
        JdbcTemplate jdbc
    ) {
        this.database = database;
        this.flyway = flyway;
        this.clients = clients;
        this.migration = migration;
        this.identityDefinitions = identityDefinitions;
        this.oauthDefinitions = oauthDefinitions;
        this.passwordEncoder = passwordEncoder;
        this.users = users;
        this.roles = roles;
        this.statements = statements;
        this.authorizationProvisioning = authorizationProvisioning;
        this.identityProvisioning = identityProvisioning;
        this.groups = groups;
        this.runtimeGroups = runtimeGroups;
        this.effectiveRoles = effectiveRoles;
        this.organizations = organizations;
        this.jdbc = jdbc;
    }

    /// Verifies that the largest value the columns of an index accept still fits into one entry of that index.
    ///
    /// PostgreSQL refuses to store a row whose index entry is larger than 2,704 bytes. A character takes up to four
    /// bytes, a GIN index stores each array element on its own, and JSON input limits a number to 1,000 digits, which
    /// PostgreSQL stores in about 510 bytes. A column without a known largest size, such as TEXT, is reported too.
    @Tag("testcase:TICKETS-TC-0015:SWUP1A4o")
    @Test
    @DisplayName("[#653] every index accepts the largest value of its columns")
    void shouldFitLargestValuesIntoEveryIndex() {
        List<@Nullable String> oversized = this.jdbc.queryForList(
            """
            select index_class.relname
            from pg_index indexed
            join pg_class index_class on index_class.oid = indexed.indexrelid
            join pg_am method on method.oid = index_class.relam
            cross join lateral unnest(indexed.indkey::int2[]) as key(attribute)
            left join pg_attribute attribute
              on attribute.attrelid = indexed.indrelid and attribute.attnum = key.attribute
            left join pg_type type on type.oid = attribute.atttypid
            cross join lateral (
              select case
                when attribute.attlen > 0 then attribute.attlen
                when type.typname = 'numeric' then 510
                when attribute.atttypmod > 0
                  and (type.typname in ('varchar', 'bpchar') or (type.typname = '_varchar' and method.amname = 'gin'))
                  then (attribute.atttypmod - 4) * 4 + 4
              end as bytes
            ) largest
            where index_class.relnamespace = 'public'::regnamespace
            group by index_class.relname
            having bool_or(largest.bytes is null) or sum(largest.bytes) + 16 > 2704
            """,
            String.class
        );

        assertThat(oversized).isEmpty();
    }

    /**
     * Verifies: migration applies the canonical schema and managed clients.
     * Given: a fresh Testcontainers database and flat YAML resources.
     * Expect: version 1, the encoded system password, and the browser client exists.
     */
    @Tag("testcase:WORKSPACE-TC-0027:mF4e9KqW")
    @Test
    @Tag("requirement:INSTALLATION-AC-0003")
    @DisplayName("installs the schema, system user, and managed OAuth clients")
    void shouldInstallRequiredStateWhenMigrationRuns() {
        var migrations = this.flyway.info().applied();
        assertThat(migrations).hasSize(1);
        assertThat(migrations[0].getVersion().getVersion()).isEqualTo("1");

        var system = this.users.findForAuthentication(SystemUser.USERNAME).orElseThrow();
        assertThat(
            this.passwordEncoder.matches("integration-password", Objects.requireNonNull(system.passwordHash()))
        ).isTrue();
        assertThat(this.effectiveRoles.effectiveRolesForPrincipal(system.id()))
            .extracting(RoleInfo::code)
            .contains("basic-user");
        assertThat(this.jdbc.queryForObject("select count(*) from organizations", Long.class)).isEqualTo(1L);
        assertThat(
            this.jdbc.queryForObject("select id from organizations where organization_key = 'default'", UUID.class)
        ).isEqualTo(OrganizationProvisioningService.DEFAULT_ORGANIZATION_ID);
        assertThat(this.jdbc.queryForObject("select count(*) from projects", Long.class)).isZero();
        assertThat(this.organizations.ensureDefaultOrganization().id()).isEqualTo(
            OrganizationProvisioningService.DEFAULT_ORGANIZATION_ID
        );
        assertThat(this.organizations.ensureDefaultOrganization().id()).isEqualTo(
            OrganizationProvisioningService.DEFAULT_ORGANIZATION_ID
        );
        assertThat(this.jdbc.queryForObject("select count(*) from organizations", Long.class)).isEqualTo(1L);

        RegisteredClient browser = this.storedClient("browser");
        assertThat(browser.getClientSettings().getSettings())
            .containsEntry("taskmigo.oauth-client.ownership", "internal")
            .containsEntry("taskmigo.internal-client.managed", "v1");
        assertThat(browser.getClientAuthenticationMethods()).containsExactly(
            ClientAuthenticationMethod.CLIENT_SECRET_BASIC
        );
        assertThat(browser.getAuthorizationGrantTypes()).containsExactlyInAnyOrder(
            AuthorizationGrantType.AUTHORIZATION_CODE,
            AuthorizationGrantType.REFRESH_TOKEN
        );
        assertThat(browser.getRedirectUris()).containsExactly("http://localhost:3000/api/auth/callback");
        assertThat(browser.getPostLogoutRedirectUris()).containsExactly("http://localhost:3000/");
        assertThat(browser.getScopes()).containsExactlyInAnyOrder(OidcScopes.OPENID, OidcScopes.PROFILE);
        assertThat(browser.getClientSettings().isRequireProofKey()).isTrue();
        assertThat(browser.getClientSettings().isRequireAuthorizationConsent()).isFalse();
        assertThat(browser.getTokenSettings().isReuseRefreshTokens()).isFalse();
        assertThat(
            this.passwordEncoder.matches(
                "browser-integration-secret",
                Objects.requireNonNull(browser.getClientSecret())
            )
        ).isTrue();
    }

    /**
     * Verifies that the Organization upgrade step keeps the work and the changes of an existing installation.
     *
     * Given: an installed version with User and Ticket data, a discussion and history, whose default Organization was renamed and moved, and no
     * applied Organization upgrade step.
     * Expect: migration applies the step once, keeps the name and the parent of the default Organization, creates no
     * other Organization or Project, keeps every Ticket, discussion, value,
     * Field, Type, Template and history event as it was, and all work belongs to the default Organization.
     */
    @Tag("testcase:WORKSPACE-TC-0027:mF4e9KqW")
    @Test
    @Tag("requirement:INSTALLATION-AC-0003")
    @Tag("requirement:INSTALLATION-FR-0007")
    @Tag("requirement:WORKSPACE-BR-0004")
    @DisplayName("keeps the default Organization and its work when an existing installation is upgraded")
    @Tag("testcase:WORKSPACE-TC-0114:tEILq-lN")
    @Tag("testcase:WORKSPACE-TC-0130:AijBNW4z")
    void shouldUpgradeExistingInstallationWithDefaultOrganization() {
        // Arrange
        var usersBefore = this.jdbc.queryForList("select id, username, status from users order by id");
        this.jdbc.update(
            """
            insert into ticket_discussions
                (id, ticket_id, title, description, created_by, created_at, last_activity_at, comment_count)
            select gen_random_uuid(), id, 'Topic', 'Text', created_by, now(), now(), 0 from tickets
            """
        );
        var workBefore = this.work();
        var parentId = UUID.randomUUID();
        this.jdbc.update(
            "insert into organizations (id, organization_key, name, created_at) values (?, 'group', 'Group', now())",
            parentId
        );
        this.jdbc.update(
            "update organizations set name = 'Renamed', parent_id = ? where id = ?",
            parentId,
            OrganizationProvisioningService.DEFAULT_ORGANIZATION_ID
        );
        this.jdbc.update("delete from migration_history where migration_id = '0.1.0-001'");

        // Act
        this.migration.migrate();

        // Assert
        assertThat(this.jdbc.queryForObject("select count(*) from organizations", Long.class)).isEqualTo(2L);
        assertThat(
            this.jdbc.queryForMap("select id, name, parent_id from organizations where organization_key = 'default'")
        ).isEqualTo(
            Map.of(
                "id",
                OrganizationProvisioningService.DEFAULT_ORGANIZATION_ID,
                "name",
                "Renamed",
                "parent_id",
                parentId
            )
        );
        assertThat(this.jdbc.queryForObject("select count(*) from projects", Long.class)).isZero();
        assertThat(
            this.jdbc.queryForList("select id, username, status from users order by id")
        ).containsExactlyElementsOf(usersBefore);
        assertThat(this.work()).isEqualTo(workBefore);
        assertThat(
            this.jdbc.queryForList(
                """
                select distinct organization_id from (
                    select organization_id from tickets
                    union all select organization_id from ticket_types
                    union all select organization_id from ticket_field_registry
                ) owned
                """,
                UUID.class
            )
        ).containsExactly(OrganizationProvisioningService.DEFAULT_ORGANIZATION_ID);
        assertThat(
            this.jdbc.queryForObject(
                "select outcome from migration_history where migration_id = '0.1.0-001'",
                String.class
            )
        ).isEqualTo("APPLIED");
    }

    /// Verifies that the default Organization starts with one administrator.
    ///
    /// Given: a new installation, and then two more migrations at the same time.
    /// Expect: the managed Role exists once with its Statements, and only the admin account has it.
    @Tag("testcase:WORKSPACE-TC-0098:MllCzxfP")
    @Test
    @Tag("requirement:INSTALLATION-FR-0007")
    @Tag("requirement:AUTHORIZATION-AC-0024")
    @Tag("requirement:AUTHORIZATION-FR-0019")
    @DisplayName("sets up the access rules of the default Organization once")
    void shouldGiveOrganizationAdministratorToAdminOnlyWhenInstalled() throws Exception {
        // Arrange
        String role = """
        select r.code || ' ' || r.managed || ' ' || count(*) from roles r
        join role_statements rs on rs.role_id = r.id
        where r.access_scope_type = 'ORGANIZATION'
        group by r.id
        """;
        List<@Nullable String> installed = this.jdbc.queryForList(role, String.class);
        assertThat(installed).singleElement().asString().startsWith("organization-administrator true ");
        assertThat(this.organizationGrants()).containsExactly("admin organization-administrator");

        // Act
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(this.migration::migrate);
            var second = executor.submit(this.migration::migrate);
            first.get();
            second.get();
        }

        // Assert
        assertThat(this.jdbc.queryForList(role, String.class)).isEqualTo(installed);
        assertThat(this.organizationGrants()).containsExactly("admin organization-administrator");
    }

    /// Verifies that a migration restores what is managed and nothing else.
    ///
    /// Given: a default Organization whose managers added a Role, took the administrator Role from the admin account,
    /// and whose managed Role lost a Statement.
    /// Expect: another migration restores the managed Role, keeps the other one, and gives nothing back.
    @Tag("testcase:ACCESS-TC-0154:1OS8Sqta")
    @Tag("testcase:WORKSPACE-TC-0099:7vK-vBDR")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0024")
    @Tag("requirement:AUTHORIZATION-FR-0019")
    @DisplayName("keeps the decisions of managers about the default Organization")
    void shouldKeepManagerDecisionsWhenMigrationRunsAgain() {
        // Arrange
        AccessScope organization = AccessScope.organization(OrganizationProvisioningService.DEFAULT_ORGANIZATION_ID);
        UUID support = this.roles.createRole(organization, "support", "Support", null, Set.of());
        UUID managed = this.authorizationProvisioning.requireRole(organization, "organization-administrator");
        Set<UUID> statements = this.roles.statementIds(Set.of(managed)).get(managed);
        this.jdbc.update("delete from subject_role_bindings where role_id = ?", managed);
        this.jdbc.update("delete from statements where code = 'organization_administrator_delegation'");

        // Act
        this.migration.migrate();

        // Assert
        assertThat(this.organizationGrants()).isEmpty();
        assertThat(this.authorizationProvisioning.requireRole(organization, "support")).isEqualTo(support);
        assertThat(this.roles.statementIds(Set.of(managed)).get(managed)).hasSameSizeAs(statements);
        assertThat(
            this.authorizationProvisioning.requireStatement(organization, "organization_administrator_delegation")
        ).isNotNull();
    }

    /// Restores actual startup fixtures, not only the migrated schema, without regenerating resource identities.
    @Test
    @DisplayName("restores installed resource identities and data from the startup baseline")
    void shouldRestoreInstalledBaseline() {
        var system = this.users.findForAuthentication(SystemUser.USERNAME).orElseThrow();
        RegisteredClient browser = this.storedClient("browser");
        var tickets = this.jdbc.queryForList("select id, title from tickets");
        var auditCount = this.jdbc.queryForObject("select count(*) from audit_logs", Long.class);

        this.jdbc.update("update users set first_name = 'Changed' where id = ?", system.id());
        this.jdbc.update("update oauth2_registered_client set client_name = 'Changed' where client_id = 'browser'");
        this.jdbc.update("update tickets set title = 'Changed'");

        this.database.reset();

        assertThat(this.users.findForAuthentication(SystemUser.USERNAME)).contains(system);
        assertThat(this.storedClient("browser").getId()).isEqualTo(browser.getId());
        assertThat(this.storedClient("browser").getClientName()).isEqualTo(browser.getClientName());
        assertThat(this.jdbc.queryForList("select id, title from tickets")).containsExactlyElementsOf(tickets);
        assertThat(this.jdbc.queryForObject("select count(*) from audit_logs", Long.class)).isEqualTo(auditCount);
    }

    /**
     * Verifies the optional example uses the canonical system creator and typed field value.
     *
     * Given: the default fresh installation.
     * Expect: rerunning installation preserves the original Ticket and schema identities.
     */
    @Tag("testcase:WORKSPACE-TC-0024:BP374Kuo")
    @Test
    @DisplayName("creates the first Ticket once through normal Ticket services")
    void shouldInitializeFirstTicketOnce() {
        var before = this.jdbc.queryForList(
            """
            select t.id, t.title, t.status, t.created_by, t.ticket_type_id, t.schema_instance_id
            from tickets t join ticket_types tt on tt.id = t.ticket_type_id
            where tt.type_key = 'task'
            """
        );
        assertThat(before)
            .singleElement()
            .satisfies(row -> {
                assertThat(row.get("title")).isEqualTo("Hello World! 👋");
                assertThat(row.get("status")).isEqualTo("OPEN");
                assertThat(row.get("created_by")).isEqualTo(
                    this.users.findForAuthentication(SystemUser.USERNAME).orElseThrow().id()
                );
            });
        assertThat(
            this.jdbc.queryForList(
                "select field_key, data_type from ticket_field_registry where field_key = 'description'"
            )
        )
            .singleElement()
            .satisfies(row -> assertThat(row).containsEntry("data_type", "STRING"));
        assertThat(
            this.jdbc.queryForList(
                "select string_value from eav_field_values where field_id = (select id from ticket_field_registry where field_key = 'description')"
            )
        )
            .singleElement()
            .satisfies(row ->
                assertThat(Objects.toString(row.get("string_value"))).contains("Welcome to Taskmigo!", "Happy tasking!")
            );

        this.migration.migrate();

        assertThat(
            this.jdbc.queryForList(
                """
                select t.id, t.title, t.status, t.created_by, t.ticket_type_id, t.schema_instance_id
                from tickets t join ticket_types tt on tt.id = t.ticket_type_id
                where tt.type_key = 'task'
                """
            )
        ).isEqualTo(before);
    }

    /**
     * Verifies that a clean migration attributes every managed resource CREATE to its declared system actor.
     *
     * Given: migration already installed the built-in User, Roles, Statements and Groups.
     * Expect: the audit trail contains creation entries for all four types without requiring an actor User record.
     */
    @Test
    @DisplayName("records system actor for all managed resource creations")
    void shouldAuditAllManagedResourcesWhenMigrationCreatesThem() {
        // Arrange
        var rows = this.jdbc.queryForList(
            """
            select entity_type, actor_username, actor_type, operation, executor, causation
            from audit_logs
            where actor_username = 'taskmigo-migration' and operation = 'CREATE'
            """
        );

        // Act + Assert
        assertThat(rows)
            .extracting(row -> row.get("entity_type"))
            .contains("user", "role", "statement", "group");
        assertThat(rows).allSatisfy(row -> {
            assertThat(row.get("actor_type")).isEqualTo("SYSTEM");
            assertThat(row.get("executor")).isEqualTo("migration");
            assertThat(row.get("causation")).isEqualTo("INSTALLATION:startup");
        });
    }

    /**
     * Verifies that rerunning an unchanged plan is audit-idempotent.
     *
     * Given: the built-in declarative state already matches persistence.
     * Expect: no new audit record is appended on the repeated migration.
     */
    @Test
    @DisplayName("does not create audit noise for unchanged migration")
    void shouldNotAppendAuditWhenMigrationIsUnchanged() {
        // Arrange
        Integer before = this.jdbc.queryForObject(
            "select count(*) from audit_logs where actor_username = 'taskmigo-migration'",
            Integer.class
        );

        // Act
        this.migration.migrate();

        // Assert
        Integer after = this.jdbc.queryForObject(
            "select count(*) from audit_logs where actor_username = 'taskmigo-migration'",
            Integer.class
        );
        assertThat(after).isEqualTo(before);
    }

    /**
     * Verifies: the flat resource loader binds OAuth clients to Spring's native property class.
     * Given: security.yaml with a registration map and placeholder values.
     * Expect: the resolved native Client contains no implicit API scope.
     */
    @Test
    @DisplayName("maps flat security YAML to the migration OAuth client model")
    void shouldBindNativeClientPropertiesWhenSecurityYamlIsLoaded() {
        OAuthClientDefinition browser = Objects.requireNonNull(this.oauthDefinitions.load().get("browser"));

        assertThat(browser.clientId()).isEqualTo("browser");
        assertThat(browser.rawSecret()).isEqualTo("browser-integration-secret");
        assertThat(browser.scopes()).containsExactlyInAnyOrder(OidcScopes.OPENID, OidcScopes.PROFILE);
    }

    /**
     * Verifies: re-running the complete migration is idempotent for initialized credentials.
     * Given: already-provisioned managed resources with persisted User and OAuth credential hashes.
     * Expect: database identifiers and both persisted credential hashes remain unchanged.
     */
    @Tag("testcase:WORKSPACE-TC-0024:BP374Kuo")
    @Test
    @DisplayName("preserves managed client and user state during reconciliation")
    void shouldPreserveStateWhenReconciliationRunsAgain() {
        String browserId = this.storedClient("browser").getId();
        String passwordHash = Objects.requireNonNull(
            this.users.findForAuthentication(SystemUser.USERNAME).orElseThrow().passwordHash()
        );
        String clientSecretHash = Objects.requireNonNull(this.storedClient("browser").getClientSecret());

        this.migration.migrate();

        assertThat(this.storedClient("browser").getId()).isEqualTo(browserId);
        assertThat(this.users.findForAuthentication(SystemUser.USERNAME).orElseThrow().passwordHash()).isEqualTo(
            passwordHash
        );
        assertThat(this.storedClient("browser").getClientSecret()).isEqualTo(clientSecretHash);
    }

    /**
     * Verifies: configured statements and roles are reconciled using their canonical codes.
     * Given: the built-in flat authorization resources.
     * Expect: statement code and role code/display name are persisted and assigned to system.
     */
    @Tag("testcase:ACCESS-TC-0021:4jecwHIy")
    @Test
    @DisplayName("reconciles built-in statements through normal role assignments")
    void shouldAssignBuiltInStatementsWhenMigrationRuns() {
        var system = this.users.findForAuthentication(SystemUser.USERNAME).orElseThrow();

        var persistedStatements = this.installedStatements();
        var persistedRoles = this.roles.effectiveRoles(this.users.roleIds(system.id()));

        assertThat(persistedStatements).extracting(StatementInfo::code).contains("system_operator_request_all");
        assertThat(persistedRoles).extracting(RoleInfo::code).contains("system-operator");
        assertThat(persistedRoles)
            .filteredOn(role -> role.code().equals("system-operator"))
            .extracting(RoleInfo::displayName)
            .contains("System Operator");
        assertThat(this.users.roleIds(system.id())).hasSize(1);
    }

    /// Verifies the production migration grants Ticket PATCH to privileged roles only.
    @Tag("testcase:ACCESS-TC-0021:4jecwHIy")
    @Test
    @DisplayName("provisions Ticket update permission for both privileged roles")
    void shouldProvisionTicketUpdateAccess() {
        assertThat(
            this.jdbc.queryForList(
                """
                select r.code from roles r
                join role_statements rs on rs.role_id = r.id
                join statements s on s.id = rs.statement_id
                where s.code = 'ticket_update_object_allow' and r.access_scope_type = 'INSTANCE'
                """,
                String.class
            )
        ).containsExactlyInAnyOrder("system-operator", "administrator");
    }

    /**
     * Verifies the tools that reveal the access of every User stay with System Operator.
     *
     * Given: the managed Roles after migration.
     * Expect: only Administrator carries the Request Deny that covers every operation of the tool.
     */
    @Tag("testcase:ACCESS-TC-0026:UIJuN3OF")
    @ParameterizedTest
    @ValueSource(strings = { "/api/v0/statement-playground(/.*)?", "/api/v0/acl-logs(/.*)?" })
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @Tag("requirement:AUTHORIZATION-FR-0015")
    @DisplayName("keeps the tools that reveal access from Administrator")
    void shouldDenyRevealingToolsToAdministratorWhenMigrationRuns(String path) {
        assertThat(
            this.jdbc.queryForList(
                """
                select r.code from roles r
                join role_statements rs on rs.role_id = r.id
                join statements s on s.id = rs.statement_id
                where s.effect = 'DENY' and s.scope = 'REQUEST' and s.policy = 'return true;' and s.path = ?
                    and r.access_scope_type = 'INSTANCE'
                """,
                String.class,
                path
            )
        ).containsExactly("administrator");
    }

    /**
     * Verifies that everyone but a System Operator carries the rule about giving that Role.
     *
     * Given: the managed Roles after migration.
     * Expect: Basic User and Administrator have every Deny of the rule, and System Operator has none.
     */
    @Tag("testcase:ACCESS-TC-0038:s98jEgns")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @DisplayName("installs the rule about giving the system operator role")
    void shouldInstallSystemOperatorRuleWhenMigrationRuns() {
        assertThat(
            this.jdbc.queryForList(
                """
                select r.code || ' ' || s.method || ' ' || s.path from roles r
                join role_statements rs on rs.role_id = r.id
                join statements s on s.id = rs.statement_id
                where s.effect = 'DENY' and s.scope = 'REQUEST' and s.policy like '%rolesOfRoles(request.body.roleIds)%'
                """,
                String.class
            )
        ).containsExactlyInAnyOrder(
            "basic-user POST /api/v0/(users|groups)",
            "basic-user POST /api/v0/roles",
            "basic-user PATCH /api/v0/users/[^/]+",
            "basic-user PATCH /api/v0/groups/[^/]+",
            "basic-user PATCH /api/v0/roles/[^/]+",
            "administrator POST /api/v0/(users|groups)",
            "administrator POST /api/v0/roles",
            "administrator PATCH /api/v0/users/[^/]+",
            "administrator PATCH /api/v0/groups/[^/]+",
            "administrator PATCH /api/v0/roles/[^/]+"
        );
    }

    /**
     * Verifies: embedded policies and scopes survive YAML provisioning.
     * Given: every built-in statement in statements.yaml.
     * Expect: each statement keeps its declared scope and uses program syntax for Request or expression syntax for Object.
     */
    @Test
    @DisplayName("persists Embedded Language policies for every built-in statement")
    void shouldPersistEmbeddedLanguagePoliciesWhenMigrationRuns() {
        Map<String, Scope> builtInScopes = Map.of(
            "system_operator_request_all",
            Scope.REQUEST,
            "system_operator_object_all",
            Scope.OBJECT,
            "administrator_request_all",
            Scope.REQUEST,
            "administrator_object_all",
            Scope.OBJECT,
            "administrator_hide_system_user",
            Scope.OBJECT
        );

        var persistedStatements = this.installedStatements();

        assertThat(persistedStatements)
            .filteredOn(statement -> builtInScopes.containsKey(statement.code()))
            .hasSize(builtInScopes.size())
            .allSatisfy(statement -> {
                assertThat(statement.scope()).isEqualTo(builtInScopes.get(statement.code()));
                assertThat(statement.policy()).isNotBlank();
            });
        assertThat(persistedStatements)
            .filteredOn(statement -> builtInScopes.containsKey(statement.code()))
            .filteredOn(statement -> statement.scope() == Scope.REQUEST)
            .allSatisfy(statement -> assertThat(statement.policy()).startsWith("return"));
        assertThat(persistedStatements)
            .filteredOn(statement -> builtInScopes.containsKey(statement.code()))
            .filteredOn(statement -> statement.scope() == Scope.OBJECT)
            .allSatisfy(statement -> assertThat(statement.policy()).doesNotStartWith("return"));
    }

    /**
     * Verifies every managed Statement target stays inside the bounded runtime regex contract.
     *
     * Given: all Statement definitions loaded from the managed migration YAML.
     * Expect: every configured target compiles, including Statements added to the resources in the future.
     */
    @Test
    @DisplayName("keeps every managed statement target compatible with bounded matching")
    void shouldCompileEveryManagedStatementTargetWhenMigrationResourcesLoad() {
        // Arrange
        List<IdentityAccessDefinition.Statement> managedStatements = this.identityDefinitions.load().statements();

        // Act + Assert
        assertThat(managedStatements)
            .isNotEmpty()
            .allSatisfy(statement -> {
                IdentityAccessDefinition.Ui ui = statement.target().ui();
                Object compiled =
                    ui == null
                        ? StatementTargetPathMatcher.compile(Objects.requireNonNull(statement.target().api()).path())
                        : UiResourcePattern.parse(ui.resource());
                assertThat(compiled).as(statement.code()).isNotNull();
            });
    }

    /**
     * Verifies: Identity provisioning treats its password input as an initial encoded credential.
     * Given: a User created with an initial hash and then reconciled with profile changes only.
     * Expect: the same User id and initial password hash are preserved while profile state is updated.
     */
    @Test
    @DisplayName("upserts users from migration data")
    void shouldUpsertManagedUserWhenUserIsMissingOrPresent() {
        String username = "migration-user";
        UUID roleId = this.authorizationProvisioning.requireRole(AccessScope.INSTANCE, "system-operator");
        UUID createdId = AuditContexts.call(
            AuditContext.system("test-provisioning", AuditExecutor.migration("migration"), AuditCause.test("create")),
            () ->
                this.identityProvisioning
                    .reconcileUser(
                        username,
                        this.passwordEncoder.encode("migration-password"),
                        Set.of("MIGRATION@EXAMPLE.COM"),
                        "Migration",
                        "User",
                        Set.of(roleId),
                        Set.of()
                    )
                    .id()
        );
        String passwordHash = Objects.requireNonNull(
            this.users.findForAuthentication(username).orElseThrow().passwordHash()
        );

        UUID reconciledId = AuditContexts.call(
            AuditContext.system("test-provisioning", AuditExecutor.migration("migration"), AuditCause.test("update")),
            () ->
                this.identityProvisioning
                    .reconcileUser(
                        username,
                        null,
                        Set.of("updated@example.com"),
                        "Updated",
                        "User",
                        Set.of(roleId),
                        Set.of()
                    )
                    .id()
        );

        assertThat(reconciledId).isEqualTo(createdId);
        assertThat(this.users.require(createdId))
            .extracting(UserInfo::firstName, UserInfo::emails)
            .containsExactly("Updated", Set.of("updated@example.com"));
        assertThat(this.users.findForAuthentication(username).orElseThrow().passwordHash()).isEqualTo(passwordHash);
    }

    /**
     * Verifies that managed User updates append the final audit row synchronously.
     *
     * Given: migration creates a managed User and later reconciles changed profile state for that same User.
     * Expect: CREATE and UPDATE commit separate audit rows attributed to the logical migration actor.
     */
    @Test
    @DisplayName("appends synchronous audit for managed user updates")
    void shouldAppendAuditWhenMigrationUpdatesManagedUser() {
        // Arrange
        String username = "audit-migration-" + UUID.randomUUID();
        String updatedEmail = username + "@example.com";
        var initial = new IdentityAccessDefinition.User(
            username,
            null,
            List.of(),
            "Before",
            "User",
            List.of(),
            List.of(),
            false
        );
        this.migrateIdentity(new IdentityAccessDefinition(List.of(initial), List.of(), List.of(), List.of()));
        UUID userId = this.users.findForAuthentication(username).orElseThrow().id();
        assertThat(this.auditRows(userId))
            .singleElement()
            .satisfies(row -> {
                assertThat(row.get("actor_username")).isEqualTo("taskmigo-migration");
                assertThat(row.get("actor_type")).isEqualTo("SYSTEM");
                assertThat(row.get("operation")).isEqualTo("CREATE");
            });

        var updated = new IdentityAccessDefinition.User(
            username,
            null,
            List.of(updatedEmail),
            "After",
            "User",
            List.of(),
            List.of(),
            false
        );

        // Act
        this.migrateIdentity(new IdentityAccessDefinition(List.of(updated), List.of(), List.of(), List.of()));

        // Assert
        assertThat(this.auditRows(userId))
            .hasSize(2)
            .anySatisfy(row -> {
                assertThat(row.get("actor_username")).isEqualTo("taskmigo-migration");
                assertThat(row.get("actor_type")).isEqualTo("SYSTEM");
                assertThat(row.get("operation")).isEqualTo("UPDATE");
                assertThat(Objects.requireNonNull(row.get("changes_json")).toString())
                    .contains("firstName", "Before", "After", "emails")
                    .doesNotContain(updatedEmail);
            });
    }

    /**
     * Verifies that declarative absence removes dependency-linked managed resources safely.
     *
     * Given: one managed Statement referenced by a Role, Group, and User, followed by the same definitions marked absent.
     * Expect: reconciliation removes User, Group, Role, and Statement without violating dependency constraints.
     */
    @Test
    @DisplayName("removes dependency-linked resources when managed definitions are absent")
    void shouldRemoveManagedResourcesWhenDefinitionsAreAbsent() {
        // Arrange
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String statementCode = "phase1_stmt_" + suffix;
        String roleCode = "phase1-role-" + suffix;
        String groupCode = "phase1-group-" + suffix;
        String username = "phase1-user-" + suffix;
        var statement = new IdentityAccessDefinition.Statement(
            statementCode,
            null,
            "allow",
            "request",
            new IdentityAccessDefinition.Target(new IdentityAccessDefinition.Api("GET", "/api/v0/users"), null),
            "return true;",
            null,
            false
        );
        var role = new IdentityAccessDefinition.Role(roleCode, "Phase 1 Role", null, List.of(statementCode), false);
        var group = new IdentityAccessDefinition.Group(groupCode, "Phase 1 Group", null, List.of(roleCode), false);
        var user = new IdentityAccessDefinition.User(
            username,
            null,
            List.of(),
            "Phase",
            "One",
            List.of(roleCode),
            List.of(groupCode),
            false
        );
        this.migrateIdentity(
            new IdentityAccessDefinition(List.of(user), List.of(role), List.of(statement), List.of(group))
        );
        var absentStatement = new IdentityAccessDefinition.Statement(
            statementCode,
            null,
            "allow",
            "request",
            new IdentityAccessDefinition.Target(new IdentityAccessDefinition.Api("GET", "/api/v0/users"), null),
            "return true;",
            null,
            true
        );
        var absentRole = new IdentityAccessDefinition.Role(roleCode, "Phase 1 Role", null, List.of(), true);
        var absentGroup = new IdentityAccessDefinition.Group(groupCode, "Phase 1 Group", null, List.of(), true);
        var absentUser = new IdentityAccessDefinition.User(
            username,
            null,
            List.of(),
            "Phase",
            "One",
            List.of(),
            List.of(),
            true
        );

        var absentDefinition = new IdentityAccessDefinition(
            List.of(absentUser),
            List.of(absentRole),
            List.of(absentStatement),
            List.of(absentGroup)
        );

        // Act
        this.migrateIdentity(absentDefinition);
        this.migrateIdentity(absentDefinition);

        // Assert
        assertThat(this.users.findForAuthentication(username)).hasValueSatisfying(authentication ->
            assertThat(authentication.active()).isFalse()
        );
        assertThat(this.groups.deleteGroup(groupCode)).isFalse();
        assertThatThrownBy(() ->
            this.authorizationProvisioning.requireRole(AccessScope.INSTANCE, roleCode)
        ).hasMessageContaining("Managed authorization Role does not exist");
        assertThat(this.installedStatements()).extracting(StatementInfo::code).doesNotContain(statementCode);
    }

    /**
     * Verifies that managed Group deletion rebuilds transitive closure rather than relying only on FK cascades.
     *
     * Given: a runtime hierarchy root -> middle -> leaf and managed deletion of the middle Group by stable code.
     * Expect: root-to-leaf closure is removed while reflexive closure for the remaining Groups is preserved.
     */
    @Test
    @DisplayName("rebuilds Group closure when managed deletion removes an intermediate Group")
    void shouldRebuildGroupClosureWhenManagedDeletionRemovesIntermediateGroup() {
        // Arrange
        String suffix = UUID.randomUUID().toString().replace("-", "");
        String rootCode = "root-" + suffix;
        String middleCode = "middle-" + suffix;
        String leafCode = "leaf-" + suffix;
        UUID root = this.runtimeGroups.create(AccessScope.INSTANCE, rootCode, "Root", null, Set.of(), Set.of());
        UUID middle = this.runtimeGroups.create(AccessScope.INSTANCE, middleCode, "Middle", null, Set.of(), Set.of());
        UUID leaf = this.runtimeGroups.create(AccessScope.INSTANCE, leafCode, "Leaf", null, Set.of(), Set.of());
        this.runtimeGroups.setChildGroups(AccessScope.INSTANCE, root, Set.of(middle));
        this.runtimeGroups.setChildGroups(AccessScope.INSTANCE, middle, Set.of(leaf));
        assertThat(this.closureCount(root, leaf)).isEqualTo(1);

        // Act
        boolean removed = AuditContexts.call(
            AuditContext.system(
                "test-provisioning",
                AuditExecutor.migration("migration"),
                AuditCause.test("group-delete")
            ),
            () -> this.groups.deleteGroup(middleCode)
        );

        // Assert
        assertThat(removed).isTrue();
        assertThat(this.closureCount(root, leaf)).isZero();
        assertThat(this.closureCount(root, root)).isEqualTo(1);
        assertThat(this.closureCount(leaf, leaf)).isEqualTo(1);
    }

    /**
     * Verifies that managed Role deletion rebuilds transitive closure instead of relying only on FK cascades.
     *
     * Given: a runtime Role hierarchy root -> middle -> leaf.
     * Expect: deleting the managed middle Role removes stale root-to-leaf closure while preserving reflexive closure.
     */
    @Test
    @DisplayName("rebuilds Role closure when managed deletion removes an intermediate Role")
    void shouldRebuildRoleClosureWhenManagedDeletionRemovesIntermediateRole() {
        // Arrange
        String suffix = UUID.randomUUID().toString().replace("-", "");
        String rootCode = "role-root-" + suffix;
        String middleCode = "role-middle-" + suffix;
        String leafCode = "role-leaf-" + suffix;
        UUID root = this.roles.createRole(AccessScope.INSTANCE, rootCode, "Root", null, Set.of());
        UUID middle = this.roles.createRole(AccessScope.INSTANCE, middleCode, "Middle", null, Set.of());
        UUID leaf = this.roles.createRole(AccessScope.INSTANCE, leafCode, "Leaf", null, Set.of());
        this.roles.setChildRoles(AccessScope.INSTANCE, root, Set.of(middle));
        this.roles.setChildRoles(AccessScope.INSTANCE, middle, Set.of(leaf));
        assertThat(this.roleClosureCount(root, leaf)).isEqualTo(1);
        // Act
        boolean removed = AuditContexts.call(
            AuditContext.system(
                "test-provisioning",
                AuditExecutor.migration("migration"),
                AuditCause.test("role-delete")
            ),
            () -> this.authorizationProvisioning.deleteRole(AccessScope.INSTANCE, middleCode)
        );

        // Assert
        assertThat(removed).isTrue();
        assertThat(this.roleClosureCount(root, leaf)).isZero();
        assertThat(this.roleClosureCount(root, root)).isEqualTo(1);
        assertThat(this.roleClosureCount(leaf, leaf)).isEqualTo(1);
    }

    /**
     * Verifies that managed OAuth client credentials rotate when desired secret input changes.
     *
     * Given: an existing managed client reconciled first with one raw secret and then with a different raw secret.
     * Expect: the persisted hash changes, matches the new secret, and no longer matches the previous secret.
     */
    @Test
    @DisplayName("rotates a managed OAuth client secret when configured secret changes")
    void shouldRotateManagedClientSecretWhenConfiguredSecretChanges() {
        // Arrange
        String clientId = "rotation-" + UUID.randomUUID();
        this.migrateOAuth(Map.of("rotation", client(clientId, "initial-secret")));
        String initialHash = Objects.requireNonNull(this.storedClient(clientId).getClientSecret());

        // Act
        this.migrateOAuth(Map.of("rotation", client(clientId, "rotated-secret")));
        String rotatedHash = Objects.requireNonNull(this.storedClient(clientId).getClientSecret());

        // Assert
        assertThat(rotatedHash).isNotEqualTo(initialHash);
        assertThat(this.passwordEncoder.matches("rotated-secret", rotatedHash)).isTrue();
        assertThat(this.passwordEncoder.matches("initial-secret", rotatedHash)).isFalse();
        var auditRows = this.jdbc.queryForList(
            "select entity_id, actor_username, operation, changes_json from audit_logs where entity_type = 'oauth-client' and entity_id = ?",
            clientId
        );
        assertThat(auditRows)
            .extracting(row -> row.get("operation"))
            .containsExactlyInAnyOrder("CREATE", "UPDATE");
        assertThat(auditRows).allSatisfy(row -> {
            assertThat(row.get("entity_id")).isEqualTo(clientId);
            assertThat(row.get("actor_username")).isEqualTo("taskmigo-migration");
            assertThat(Objects.requireNonNull(row.get("changes_json")).toString())
                .contains("clientSecret", "\"sensitive\":true")
                .doesNotContain("initial-secret", "rotated-secret", initialHash, rotatedHash);
        });
        this.migrateOAuth(Map.of("rotation", client(clientId, "rotated-secret")));
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from audit_logs where entity_type = 'oauth-client' and entity_id = ?",
                Integer.class,
                clientId
            )
        ).isEqualTo(2);
    }

    /**
     * Verifies: serializable reconciliation converges concurrent attempts to one registered client.
     * Given: two submitted reconciliation tasks for the same registration.
     * Expect: one managed client remains and no duplicate client id is created.
     */
    @Test
    @DisplayName("creates one registration during concurrent internal client reconciliation")
    void shouldCreateOneRegistrationWhenInternalClientReconciliationIsConcurrent() throws Exception {
        String clientId = "concurrent-" + UUID.randomUUID();
        var configuredClients = Map.of("concurrent", client(clientId, "concurrent-secret"));

        try (var executor = Executors.newFixedThreadPool(2)) {
            doReturn(OAuthClientDefinitionLoader.oauthClients(configuredClients)).when(this.oauthDefinitions).load();
            var first = executor.submit(this.migration::migrate);
            var second = executor.submit(this.migration::migrate);
            first.get();
            second.get();
        }

        assertThat(this.storedClient(clientId).getId()).isEqualTo("concurrent");
    }

    /**
     * Verifies: migration refuses to adopt a client without the internal ownership marker.
     * Given: an existing user-owned registration with the same client id.
     * Expect: reconciliation fails closed and leaves that registration unmanaged.
     */
    @Test
    @DisplayName("refuses to adopt an unmanaged internal OAuth client")
    void shouldRejectClientWhenInternalClientIsUnmanaged() {
        String clientId = "unmanaged-" + UUID.randomUUID();
        this.clients.save(
            RegisteredClient.withId(UUID.randomUUID().toString())
                .clientId(clientId)
                .clientSecret(this.passwordEncoder.encode("secret"))
                .clientName("Unmanaged")
                .clientAuthenticationMethod(ClientAuthenticationMethod.CLIENT_SECRET_BASIC)
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .authorizationGrantType(AuthorizationGrantType.REFRESH_TOKEN)
                .redirectUri("http://localhost:3000/api/auth/callback")
                .postLogoutRedirectUri("http://localhost:3000/")
                .scope(OidcScopes.OPENID)
                .scope(OidcScopes.PROFILE)
                .build()
        );

        assertThatThrownBy(() ->
            this.migrateOAuth(Map.of("unmanaged", client(clientId, "secret")))
        ).hasMessageContaining("Refusing to adopt unmanaged OAuth client");
    }

    private List<StatementInfo> installedStatements() {
        return this.statements.statementsByIds(
            this.jdbc
                .queryForList("select id from statements where access_scope_type = 'INSTANCE'", UUID.class)
                .stream()
                .map(Objects::requireNonNull)
                .toList()
        );
    }

    /// Returns the people who have a Role of the default Organization, with the code of the Role.
    private List<@Nullable String> organizationGrants() {
        return this.jdbc.queryForList(
            """
            select u.username || ' ' || r.code from subject_role_bindings b
            join roles r on r.id = b.role_id
            join users u on u.id = b.subject_id
            where r.access_scope_id = ?
            order by 1
            """,
            String.class,
            OrganizationProvisioningService.DEFAULT_ORGANIZATION_ID
        );
    }

    private int closureCount(UUID ancestorId, UUID descendantId) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select count(*) from group_hierarchy_closure where ancestor_group_id = ? and descendant_group_id = ?",
                Integer.class,
                ancestorId,
                descendantId
            )
        );
    }

    private int roleClosureCount(UUID ancestorId, UUID descendantId) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select count(*) from role_hierarchy_closure where ancestor_role_id = ? and descendant_role_id = ?",
                Integer.class,
                ancestorId,
                descendantId
            )
        );
    }

    private void migrateIdentity(IdentityAccessDefinition definition) {
        doReturn(definition).when(this.identityDefinitions).load();
        this.migration.migrate();
    }

    private void migrateOAuth(Map<String, Client> clients) {
        doReturn(OAuthClientDefinitionLoader.oauthClients(clients)).when(this.oauthDefinitions).load();
        this.migration.migrate();
    }

    private List<Map<String, @Nullable Object>> auditRows(UUID userId) {
        return this.jdbc.queryForList(
            "select actor_id, actor_username, actor_type, operation, executor, causation, changes_json from audit_logs where entity_type = 'user' and entity_id = ?",
            userId.toString()
        );
    }

    private RegisteredClient storedClient(String clientId) {
        return Objects.requireNonNull(this.clients.findByClientId(clientId));
    }

    private static Client client(String clientId, String clientSecret) {
        Client client = new Client();
        var registration = client.getRegistration();
        registration.setClientId(clientId);
        registration.setClientSecret(clientSecret);
        registration.setClientAuthenticationMethods(new LinkedHashSet<>(Set.of("client_secret_basic")));
        registration.setAuthorizationGrantTypes(new LinkedHashSet<>(Set.of("authorization_code", "refresh_token")));
        registration.setRedirectUris(new LinkedHashSet<>(Set.of("http://localhost:3000/api/auth/callback")));
        registration.setPostLogoutRedirectUris(new LinkedHashSet<>(Set.of("http://localhost:3000/")));
        registration.setScopes(new LinkedHashSet<>(Set.of("openid", "profile")));
        client.setRequireProofKey(true);
        client.setRequireAuthorizationConsent(false);
        return client;
    }

    /// Reads every row that belongs to work.
    private Map<String, List<String>> work() {
        return List.of(
            "tickets",
            "ticket_types",
            "ticket_field_registry",
            "ticket_discussions",
            "eav_schema_versions",
            "eav_field_definitions",
            "eav_field_values",
            "audit_logs"
        )
            .stream()
            .collect(
                Collectors.toMap(Function.identity(), table -> {
                    List<String> rows = this.jdbc
                        .queryForList("select to_jsonb(t)::text from " + table + " t order by 1", String.class)
                        .stream()
                        .map(String::valueOf)
                        .toList();
                    assertThat(rows).as(table).isNotEmpty();
                    return rows;
                })
            );
    }
}
