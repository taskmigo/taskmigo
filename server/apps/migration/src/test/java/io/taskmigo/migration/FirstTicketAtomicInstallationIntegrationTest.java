package io.taskmigo.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.AccessScopeFields;
import io.taskmigo.authorization.object.application.api.ObjectAuthorization;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.migration.install.InstallStep;
import io.taskmigo.migration.install.ticket.TicketSeedDefinition;
import io.taskmigo.migration.install.ticket.TicketSeedLoader;
import io.taskmigo.migration.reconciliation.ReconciliationExecutor;
import io.taskmigo.migration.upgrade.UpgradeStep;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.organization.provisioning.application.api.OrganizationProvisioningService;
import io.taskmigo.query.QuerySchemaView;
import io.taskmigo.testing.postgres.PostgresDatabaseReset;
import io.taskmigo.testing.postgres.ResettablePostgresTest;
import io.taskmigo.ticket.application.api.TicketInfo;
import io.taskmigo.ticket.application.api.TicketPatch;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.type.application.api.TicketTypeException;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.info.BuildProperties;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestConstructor;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.testcontainers.postgresql.PostgreSQLContainer;

@ResettablePostgresTest
@SpringBootTest(
    properties = {
        "TM_SYSTEM_PASSWORD=integration-password",
        "TM_BROWSER_CLIENT_SECRET=browser-integration-secret",
        "TM_BROWSER_HOST_NAME=http://localhost:3000",
        "TM_BROWSER_AUTHENTICATION_ENABLED=true",
    }
)
@Import(FirstTicketAtomicInstallationIntegrationTest.UpgradeConfiguration.class)
@MockitoBean(name = "migrationStartupRunner", types = ApplicationRunner.class)
@MockitoBean(name = "additionalInitializer", types = InstallStep.class)
@MockitoSpyBean(types = { ReconciliationExecutor.class, TicketSeedLoader.class })
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@Tag("feature/installation")
@Tag("feature/organizations")
@Tag("feature/tickets")
class FirstTicketAtomicInstallationIntegrationTest {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();

    private final MigrationPipeline migration;
    private final TicketSeedLoader seeds;
    private final TicketTypeService types;
    private final TicketService tickets;
    private final AccessScopeFields fields;
    private final RequestAuthorization requestAuthorization;
    private final ObjectAuthorization objectAuthorization;
    private final List<QuerySchemaView> schemas;
    private final JdbcTemplate jdbc;
    private final PostgresDatabaseReset database;
    private final PostgreSQLContainer postgres;
    private final InstallStep additionalInitializer;
    private final ReconciliationExecutor reconciler;
    private final TestUpgradeStep upgradeStep;
    private final BuildProperties build;

    FirstTicketAtomicInstallationIntegrationTest(
        MigrationPipeline migration,
        TicketSeedLoader seeds,
        TicketTypeService types,
        TicketService tickets,
        AccessScopeFields fields,
        RequestAuthorization requestAuthorization,
        ObjectAuthorization objectAuthorization,
        List<QuerySchemaView> schemas,
        JdbcTemplate jdbc,
        PostgresDatabaseReset database,
        PostgreSQLContainer postgres,
        @Qualifier("additionalInitializer") InstallStep additionalInitializer,
        ReconciliationExecutor reconciler,
        TestUpgradeStep upgradeStep,
        BuildProperties build
    ) {
        this.migration = migration;
        this.seeds = seeds;
        this.types = types;
        this.tickets = tickets;
        this.fields = fields;
        this.requestAuthorization = requestAuthorization;
        this.objectAuthorization = objectAuthorization;
        this.schemas = schemas;
        this.jdbc = jdbc;
        this.database = database;
        this.postgres = postgres;
        this.additionalInitializer = additionalInitializer;
        this.reconciler = reconciler;
        this.upgradeStep = upgradeStep;
        this.build = build;
    }

    /// Restores the migrated baseline and verifies scenario isolation.
    @BeforeEach
    void verifyScenarioIsolation() {
        this.upgradeStep.fail = false;
        verifyNoInteractions(this.additionalInitializer, this.reconciler, this.seeds);
        assertThat(this.jdbc.queryForObject("select count(*) from installation_state", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from migration_history", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from users", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from roles", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from statements", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from oauth2_registered_client", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from audit_logs", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from ticket_field_registry", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from ticket_types", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from tickets", Long.class)).isZero();
    }

    /// Verifies a reset restores schema objects, migration history and default data through the existing datasource.
    @Test
    @DisplayName("restores the migrated database baseline after schema and data changes")
    void shouldRestoreMigratedBaseline() {
        this.jdbc.update("update application_configuration set configuration_value = 'P1D'");
        this.jdbc.update("delete from flyway_schema_history");
        this.jdbc.execute("create table reset_probe (id integer primary key)");
        this.jdbc.execute("drop table spring_session_attributes");

        this.database.reset();

        assertThat(
            this.jdbc.queryForObject(
                "select configuration_value from application_configuration where configuration_key = 'retention.user'",
                String.class
            )
        ).isEqualTo("P30D");
        assertThat(this.jdbc.queryForObject("select count(*) from flyway_schema_history", Long.class)).isPositive();
        assertThat(
            this.jdbc.queryForObject("select to_regclass('public.reset_probe') is null", Boolean.class)
        ).isTrue();
        assertThat(this.jdbc.queryForObject("select count(*) from spring_session_attributes", Long.class)).isZero();
    }

    /// Rejects a reset while a scenario owns a pooled connection and resumes the pool after rejection.
    @Test
    @DisplayName("rejects a database reset with a borrowed connection without changing the database")
    void shouldRejectResetWhileConnectionIsBorrowed() throws SQLException {
        try (var connection = Objects.requireNonNull(this.jdbc.getDataSource()).getConnection()) {
            assertThatThrownBy(this.database::reset)
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Cannot reset a database with borrowed connections");
            assertThat(connection.isValid(1)).isTrue();
        }

        this.jdbc.update("update application_configuration set configuration_value = 'P1D'");
        this.database.reset();

        assertThat(
            this.jdbc.queryForObject(
                "select configuration_value from application_configuration where configuration_key = 'retention.user'",
                String.class
            )
        ).isEqualTo("P30D");
    }

    /// Drains an independently connected idle backend before restoring the database without affecting other databases.
    @Test
    @DisplayName("drains idle PostgreSQL backends only in the resettable database")
    void shouldDrainIdleDatabaseBackends() throws SQLException {
        try (
            var idle = DriverManager.getConnection(
                this.postgres.getJdbcUrl(),
                this.postgres.getUsername(),
                this.postgres.getPassword()
            );
            var admin = DriverManager.getConnection(
                this.postgres.getJdbcUrl().replace("/" + this.postgres.getDatabaseName(), "/postgres"),
                this.postgres.getUsername(),
                this.postgres.getPassword()
            )
        ) {
            assertThat(idle.isValid(1)).isTrue();
            this.jdbc.update("update application_configuration set configuration_value = 'P1D'");

            this.database.reset();

            assertThat(idle.isValid(1)).isFalse();
            assertThat(admin.isValid(1)).isTrue();
            assertThat(
                this.jdbc.queryForObject(
                    "select configuration_value from application_configuration where configuration_key = 'retention.user'",
                    String.class
                )
            ).isEqualTo("P30D");
        }
    }

    /// Verifies a failed seed rolls back both mandatory provisioning and earlier optional writes.
    @Tag("testcase:WORKSPACE-TC-0025:6SNKPrKK")
    @Test
    @Tag("requirement:INSTALLATION-AC-0003")
    @DisplayName("rolls back the entire first installation when the seed Type conflicts")
    void shouldRollbackFailedSeed() {
        this.jdbc.update(
            "insert into organizations (id, organization_key, name, created_at) values (?, 'default', 'Existing', now())",
            OrganizationProvisioningService.DEFAULT_ORGANIZATION_ID
        );
        var existing = this.types.create(OWNER, "task", "Existing Type", List.of());
        assertThatThrownBy(() -> this.migration.migrate()).isInstanceOf(TicketTypeException.class);

        assertThat(this.jdbc.queryForObject("select count(*) from users", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from roles", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from statements", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from oauth2_registered_client", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select name from organizations", String.class)).isEqualTo("Existing");
        assertThat(this.jdbc.queryForObject("select count(*) from audit_logs", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from ticket_field_registry", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from tickets", Long.class)).isZero();
        assertThat(this.types.list(OWNER)).containsExactly(existing);
        assertThat(this.jdbc.queryForObject("select count(*) from migration_history", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from installation_state", Long.class)).isZero();
    }

    /// Verifies concurrent fresh installs converge and both privileged principals can edit the actual seed.
    @Tag("testcase:WORKSPACE-TC-0022:pPkPj3GU")
    @Tag("testcase:WORKSPACE-TC-0027:mF4e9KqW")
    @Test
    @Tag("requirement:INSTALLATION-AC-0003")
    @DisplayName("concurrent fresh installations create one editable example Ticket")
    void shouldInitializeExactlyOnceUnderConcurrency() throws Exception {
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var first = executor.submit(() -> {
                ready.countDown();
                start.await();
                this.migration.migrate();
                return true;
            });
            var second = executor.submit(() -> {
                ready.countDown();
                start.await();
                this.migration.migrate();
                return true;
            });
            try {
                assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            } finally {
                start.countDown();
            }
            assertThat(first.get(60, TimeUnit.SECONDS)).isTrue();
            assertThat(second.get(60, TimeUnit.SECONDS)).isTrue();
        }

        assertThat(this.jdbc.queryForObject("select count(*) from tickets", Long.class)).isEqualTo(1L);
        assertThat(this.jdbc.queryForObject("select count(*) from organizations", Long.class)).isEqualTo(1L);
        assertThat(
            this.jdbc.queryForObject("select id from organizations where organization_key = 'default'", UUID.class)
        ).isEqualTo(OrganizationProvisioningService.DEFAULT_ORGANIZATION_ID);
        assertThat(this.jdbc.queryForObject("select count(*) from projects", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from ticket_types", Long.class)).isEqualTo(1L);
        assertThat(this.jdbc.queryForObject("select count(*) from ticket_field_registry", Long.class)).isEqualTo(1L);
        UUID ticketId = Objects.requireNonNull(this.jdbc.queryForObject("select id from tickets", UUID.class));

        for (String username : List.of("system", "admin")) {
            assertCanUpdateSeed(username, ticketId);
        }

        this.migration.migrate();
        assertThat(
            this.jdbc.queryForObject("select title from tickets where id = ?", String.class, ticketId)
        ).isEqualTo("Edited by admin");
        assertThat(this.jdbc.queryForObject("select count(*) from tickets", Long.class)).isEqualTo(1L);
    }

    /**
     * Verifies that different Types reuse the same registered field rather than duplicating it.
     *
     * Given: a first-install plan with Task and Bug referencing description and the example disabled.
     * Expect: one field, two active templates referencing that field, and no Tickets.
     */
    @Test
    @DisplayName("shares a registered field across seeded Types even when the example is disabled")
    void shouldReuseRegisteredFieldWhenMultipleTypesReferenceIt() {
        // Arrange
        var defaults = this.seeds.load();
        var task = defaults.ticketTypes().getFirst();
        var seed = new TicketSeedDefinition(
            defaults.ticketFields(),
            List.of(task, new TicketSeedDefinition.TicketType("bug", "Bug", task.fields())),
            defaults.tickets()
        );

        // Act
        doReturn(seed).when(this.seeds).load();
        doReturn(false).when(this.seeds).examplesEnabled();
        this.migration.migrate();

        // Assert
        UUID fieldId = Objects.requireNonNull(
            this.jdbc.queryForObject("select id from ticket_field_registry", UUID.class)
        );
        assertThat(this.types.list(OWNER))
            .hasSize(2)
            .allSatisfy(type ->
                assertThat(type.currentTemplate().fields())
                    .singleElement()
                    .satisfies(field -> assertThat(field.fieldId()).isEqualTo(fieldId))
            );
        assertThat(this.jdbc.queryForObject("select count(*) from tickets", Long.class)).isZero();
    }

    /**
     * Verifies that a separately registered initializer runs once without modifying the installer.
     *
     * Given: a fresh database and a second initializer registered as a Spring bean.
     * Expect: the initializer executes only on the first successful installation.
     */
    @Test
    @DisplayName("invokes an additional initializer only on first installation")
    void shouldInvokeAdditionalInitializerOnceWhenInstallationRunsAgain() {
        // Arrange

        // Act
        this.migration.migrate();
        this.migration.migrate();

        // Assert
        var order = inOrder(this.reconciler, this.additionalInitializer);
        order.verify(this.reconciler).reconcile();
        order.verify(this.additionalInitializer).execute();
        order.verify(this.reconciler).reconcile();
        order.verifyNoMoreInteractions();
        verify(this.seeds, times(1)).load();
    }

    /**
     * Verifies that fresh installations record history without running historical transformations.
     *
     * Given: a registered historical upgrade step and a fresh database.
     * Expect: the step is baselined, not executed, even after reconciliation runs again.
     */
    @Test
    @DisplayName("baselines historical upgrades on fresh installation")
    void shouldBaselineHistoricalStepsWhenInstallingFresh() {
        // Arrange

        // Act
        this.migration.migrate();
        this.migration.migrate();

        // Assert
        assertThat(this.outcome()).isEqualTo("BASELINED");
        assertThat(this.installedVersion()).isEqualTo(this.build.getVersion());
        // #701: Fresh installs baseline both the Organization bootstrap and this historical upgrade.
        assertThat(
            this.jdbc.queryForList("select migration_id from migration_history order by migration_id", String.class)
        ).containsExactly("0.1.0-001", "1.2.0-001");
        assertThat(this.jdbc.queryForObject("select title from tickets", String.class)).startsWith("Hello World");
    }

    /**
     * Verifies a pending upgrade executes on an existing installation and is not replayed.
     *
     * Given: an installed database with the test step absent from history.
     * Expect: the historical change is applied once and recorded as applied.
     */
    @Test
    @DisplayName("executes only pending upgrade steps on an existing installation")
    void shouldApplyPendingUpgradeWhenHistoryIsMissing() {
        // Arrange
        this.migration.migrate();
        var originalTitle = this.jdbc.queryForObject("select title from tickets", String.class);
        this.jdbc.update("delete from migration_history where migration_id = '1.2.0-001'");

        // Act
        this.migration.migrate();
        this.migration.migrate();

        // Assert
        assertThat(this.outcome()).isEqualTo("APPLIED");
        assertThat(this.jdbc.queryForObject("select title from tickets", String.class)).isEqualTo(
            originalTitle + " [upgraded]"
        );
    }

    /**
     * Verifies that upgrade data and completion history roll back together.
     *
     * Given: an installed database with a pending step that fails after mutating a Ticket.
     * Expect: neither mutation nor completion survives, and a later successful run applies the step once.
     */
    @Tag("testcase:WORKSPACE-TC-0025:6SNKPrKK")
    @Test
    @DisplayName("rolls back a failed upgrade before recording completion")
    void shouldRollbackUpgradeWhenStepFails() {
        // Arrange
        this.migration.migrate();
        var originalTitle = this.jdbc.queryForObject("select title from tickets", String.class);
        this.jdbc.update("delete from migration_history where migration_id = '1.2.0-001'");
        this.jdbc.update("update installation_state set installed_version = '0.0.0'");
        this.upgradeStep.fail = true;

        // Act + Assert
        assertThatThrownBy(() -> this.migration.migrate()).isInstanceOf(IllegalStateException.class);
        assertThat(this.jdbc.queryForObject("select title from tickets", String.class)).isEqualTo(originalTitle);
        // #701: The Organization baseline remains while the pending historical step rolls back.
        assertThat(
            this.jdbc.queryForList("select migration_id from migration_history order by migration_id", String.class)
        ).containsExactly("0.1.0-001");
        assertThat(this.installedVersion()).isEqualTo("0.0.0");

        this.upgradeStep.fail = false;
        this.migration.migrate();
        assertThat(this.installedVersion()).isEqualTo(this.build.getVersion());
        assertThat(this.outcome()).isEqualTo("APPLIED");
        assertThat(this.jdbc.queryForObject("select title from tickets", String.class)).isEqualTo(
            originalTitle + " [upgraded]"
        );
    }

    /**
     * Verifies the data migration pipeline rejects a newer installed version before reconciliation.
     *
     * Given: a database installed by a newer build.
     * Expect: no additional reconciliation and the stored version remains unchanged.
     */
    @Tag("testcase:WORKSPACE-TC-0026:sXbFmCK9")
    @Test
    @DisplayName("rejects a downgrade before reconciliation")
    void shouldRejectDowngrade() {
        // Arrange
        this.migration.migrate();
        this.jdbc.update("update installation_state set installed_version = '999.0.0'");

        // Act + Assert
        assertThatThrownBy(() -> this.migration.migrate())
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("older Taskmigo version");
        verify(this.reconciler, times(1)).reconcile();
        assertThat(this.installedVersion()).isEqualTo("999.0.0");
    }

    /**
     * Verifies that a version-only upgrade advances installation state without replaying data steps.
     *
     * Given: an older installed version and no pending upgrade steps.
     * Expect: the recorded version advances even though no historical transformations run.
     */
    @Test
    @DisplayName("records successful version-only upgrades")
    void shouldRecordVersionOnlyUpgrade() {
        // Arrange
        this.migration.migrate();
        this.jdbc.update("update installation_state set installed_version = '0.0.0'");

        // Act
        this.migration.migrate();

        // Assert
        assertThat(this.installedVersion()).isEqualTo(this.build.getVersion());
        assertThat(this.outcome()).isEqualTo("BASELINED");
        verify(this.additionalInitializer, times(1)).execute();
    }

    private String installedVersion() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select installed_version from installation_state", String.class)
        );
    }

    private String outcome() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select outcome from migration_history where migration_id = '1.2.0-001'",
                String.class
            )
        );
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class UpgradeConfiguration {

        @Bean
        TestUpgradeStep upgradeStep(JdbcTemplate jdbc) {
            return new TestUpgradeStep(jdbc);
        }
    }

    static final class TestUpgradeStep implements UpgradeStep {

        private final JdbcTemplate jdbc;
        private boolean fail;

        TestUpgradeStep(JdbcTemplate jdbc) {
            this.jdbc = jdbc;
        }

        @Override
        public String id() {
            return "1.2.0-001";
        }

        @Override
        public void execute() {
            this.jdbc.update("update tickets set title = title || ' [upgraded]'");
            if (this.fail) {
                throw new IllegalStateException("test upgrade failure");
            }
        }
    }

    private void assertCanUpdateSeed(String username, UUID ticketId) {
        UUID userId = Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = ?", UUID.class, username)
        );
        AccessScope accessScope = AccessScope.organization(OWNER.organizationId());
        var decision = this.requestAuthorization.authorize(
            new AuthorizationPrincipal(userId, username),
            new AuthorizationRequest(
                "PATCH",
                "/api/v0/tickets/" + ticketId,
                Map.of("ticketId", ticketId.toString())
            ).in(accessScope)
        );
        assertThat(decision.granted()).isTrue();
        var schema = this.schemas
            .stream()
            .filter(value -> value.operation().equals("tickets.update"))
            .findFirst()
            .orElseThrow();
        var context = this.fields.in(accessScope);
        var predicate = this.objectAuthorization.<TicketInfo>authorize(decision.context(), schema, context);
        var updated = AuditContexts.call(
            AuditContext.system("test", AuditExecutor.test("migration-test"), AuditCause.job("ticket-update")),
            () ->
                this.tickets.update(
                    OWNER,
                    ticketId,
                    new TicketPatch("Edited by " + username, null, Map.of()),
                    predicate,
                    context
                )
        );
        assertThat(updated.title()).isEqualTo("Edited by " + username);
    }
}
