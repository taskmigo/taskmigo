package io.taskmigo.web;

import static java.util.concurrent.TimeUnit.MILLISECONDS;
import static java.util.concurrent.TimeUnit.SECONDS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.RabbitTestConfiguration;
import io.taskmigo.WebDatabaseTestConfiguration;
import io.taskmigo.audit.application.append.AuditAppendService;
import io.taskmigo.audit.application.privacy.AuditPrivacyService;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.audit.event.AuditEvent;
import io.taskmigo.audit.model.AuditActor;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.identity.provisioning.application.api.IdentityProvisioningService;
import io.taskmigo.identity.user.application.api.UserRegistrationService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.organization.application.api.OrganizationManagementService;
import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.testing.postgres.ResettablePostgresTest;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeoutException;
import org.jspecify.annotations.NullMarked;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestConstructor;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@ResettablePostgresTest
@SpringBootTest(
    properties = {
        "taskmigo.oauth.signing-key-file=build/test-data/oauth-signing-key.pem",
        "taskmigo.oauth.signing-key-auto-create=true",
    }
)
@Import({ WebDatabaseTestConfiguration.class, RabbitTestConfiguration.class })
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@NullMarked
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
class AuditTransactionIntegrationTest {

    private final JdbcTemplate jdbc;
    private final AuditAppendService audits;
    private final AuditPrivacyService privacy;
    private final UserService users;
    private final UserRegistrationService registrations;
    private final IdentityProvisioningService provisioning;
    private final OrganizationManagementService organizations;
    private final PlatformTransactionManager transactions;

    AuditTransactionIntegrationTest(
        JdbcTemplate jdbc,
        AuditAppendService audits,
        AuditPrivacyService privacy,
        UserService users,
        UserRegistrationService registrations,
        IdentityProvisioningService provisioning,
        OrganizationManagementService organizations,
        PlatformTransactionManager transactions
    ) {
        this.jdbc = jdbc;
        this.audits = audits;
        this.privacy = privacy;
        this.users = users;
        this.registrations = registrations;
        this.provisioning = provisioning;
        this.organizations = organizations;
        this.transactions = transactions;
    }

    /**
     * Verifies that ordinary User registration emits the same complete audit event as managed provisioning.
     *
     * Given: an authenticated User actor originating a runtime registration through the application service.
     * Expect: a single CREATE event with actor, executor, cause and the created profile fields.
     */
    @Test
    @DisplayName("records runtime User CREATE with the initiating actor")
    void shouldAuditRuntimeUserRegistration() {
        // Arrange
        UUID actorId = UUID.randomUUID();
        String username = "runtime-audit-" + UUID.randomUUID();
        AuditContext context = AuditContext.user(
            actorId,
            "operator",
            AuditExecutor.test("web-test"),
            AuditCause.test("runtime-registration")
        );

        // Act
        UUID userId = AuditContexts.call(context, () ->
            this.registrations.register(
                username,
                Set.of("audit@example.com"),
                "Audit",
                "Registration",
                Set.of(),
                Set.of(),
                _ -> {}
            )
        );

        // Assert
        assertThat(
            this.jdbc.queryForList(
                """
                select actor_id, actor_username, actor_type, operation, executor, causation, changes_json
                from audit_logs where entity_type = 'user' and entity_id = ?
                """,
                userId.toString()
            )
        )
            .singleElement()
            .satisfies(row -> {
                assertThat(row.get("actor_id")).isEqualTo(actorId);
                assertThat(row.get("actor_username")).isEqualTo("operator");
                assertThat(row.get("actor_type")).isEqualTo("USER");
                assertThat(row.get("operation")).isEqualTo("CREATE");
                assertThat(row.get("executor")).isEqualTo("web-test");
                assertThat(row.get("causation")).isEqualTo("TEST:runtime-registration");
                assertThat(Objects.requireNonNull(row.get("changes_json")).toString())
                    .contains("username", "firstName", "lastName", "emails", "roleIds", "groupIds")
                    .doesNotContain("audit@example.com");
            });
    }

    /**
     * Verifies that User CREATE cannot bypass actor attribution even outside the HTTP entry point.
     *
     * Given: a direct application registration with no trusted AuditContext.
     * Expect: fail-fast attribution aborts the enclosing transaction and preserves no new User row.
     */
    @Tag("testcase:AUDIT-TC-0001:-YILwHAZ")
    @Test
    @DisplayName("rolls back runtime User registration when no actor is declared")
    void shouldRollbackRuntimeRegistrationWithoutActor() {
        // Arrange
        String username = "runtime-unattributed-" + UUID.randomUUID();

        // Act + Assert
        assertThatThrownBy(() ->
            this.registrations.register(username, Set.of(), "No", "Actor", Set.of(), Set.of(), _ -> {})
        )
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("requires an explicit AuditContext");
        assertThat(
            this.jdbc.queryForObject("select count(*) from users where username = ?", Integer.class, username)
        ).isZero();
    }

    /**
     * Verifies that an Organization changes only together with its audit event.
     *
     * Given: a direct request for a new Organization and for a new name of the default one, with no trusted
     * AuditContext, so that no event can be recorded.
     * Expect: both fail, and the Organizations are the same as before.
     */
    @Test
    @Tag("requirement:AUDIT-FR-0015")
    @Tag("requirement:AUDIT-AC-0001")
    @DisplayName("rolls back an Organization change that cannot be audited")
    @Tag("testcase:AUDIT-TC-0027:WEQRLXwo")
    void shouldRollbackOrganizationChangeWhenItCannotBeAudited() {
        // Arrange
        var before = this.jdbc.queryForList("select * from organizations");

        // Act + Assert
        assertThatThrownBy(() -> this.organizations.create("unattributed", "Unattributed", null, List.of()))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("requires an explicit AuditContext");
        assertThatThrownBy(() -> this.organizations.rename(DefaultOrganization.ID, "Unattributed")).isInstanceOf(
            IllegalStateException.class
        );
        assertThat(this.jdbc.queryForList("select * from organizations")).isEqualTo(before);
    }

    /**
     * Verifies that a User mutation and its audit record are committed synchronously as one operation.
     *
     * Given: an existing User whose direct Role assignment changes.
     * Expect: the assignment and final audit row both exist when the service call returns.
     */
    @Test
    @DisplayName("commits user mutation and audit row synchronously")
    void shouldCommitAuditWithUserMutationWhenAuditPersistenceSucceeds() {
        // Arrange
        UUID userId = this.insertUser();
        UUID roleId = this.insertRole();
        UUID actorId = UUID.randomUUID();

        // Act
        AuditContexts.run(
            AuditContext.user(actorId, "operator", AuditExecutor.test("web-test"), AuditCause.test("role-update")),
            () -> this.users.setRoles(userId, Set.of(roleId))
        );

        // Assert
        assertThat(this.bindingCount(userId)).isOne();
        assertThat(
            this.jdbc.queryForList(
                """
                select actor_id, actor_username, occurred_at, changes_json
                from audit_logs
                where entity_type = 'user' and entity_id = ?
                """,
                userId.toString()
            )
        )
            .singleElement()
            .satisfies(row -> {
                assertThat(row.get("actor_id")).isEqualTo(actorId);
                assertThat(row.get("actor_username")).isEqualTo("operator");
                Timestamp occurredAt = (Timestamp) Objects.requireNonNull(row.get("occurred_at"));
                assertThat(occurredAt.toInstant().getNano() % 1_000_000).isZero();
                assertThat(Objects.requireNonNull(row.get("changes_json")).toString()).contains(
                    "roleIds",
                    roleId.toString()
                );
            });
    }

    /**
     * Verifies that synchronous audit append cannot create its own independent transaction.
     *
     * Given: a valid audit event invoked directly without an owning business transaction.
     * Expect: the append boundary rejects the call because caller-owned transaction propagation is mandatory.
     */
    @Test
    @DisplayName("requires an existing transaction for audit append")
    void shouldRequireExistingTransactionWhenAuditAppendIsCalledDirectly() {
        // Arrange
        AuditEvent event = new AuditEvent(
            UUID.randomUUID(),
            "user",
            UUID.randomUUID(),
            new AuditActor(UUID.randomUUID(), "operator"),
            Instant.parse("2026-10-01T00:00:00Z"),
            List.of(AuditChange.visible("firstName", "Before", "After"))
        );

        // Act + Assert
        assertThatThrownBy(() -> this.audits.append(event)).isInstanceOf(IllegalTransactionStateException.class);
    }

    /**
     * Verifies that privacy scrubbing cannot create its own independent transaction.
     *
     * Given: a User id passed directly to the privacy boundary without an owning business transaction.
     * Expect: the privacy boundary rejects the call because caller-owned transaction propagation is mandatory.
     */
    @Test
    @DisplayName("requires an existing transaction for audit privacy scrubbing")
    void shouldRequireExistingTransactionWhenAuditPrivacyScrubIsCalledDirectly() {
        // Arrange
        UUID userId = UUID.randomUUID();

        // Act + Assert
        assertThatThrownBy(() -> this.privacy.scrubUser(userId)).isInstanceOf(IllegalTransactionStateException.class);
    }

    /**
     * Verifies that an audit persistence failure aborts the owning User mutation.
     *
     * Given: PostgreSQL rejects insertion into audit_logs during a real Role mutation.
     * Expect: the service fails and the Role assignment is rolled back with the audit write.
     */
    @Tag("testcase:AUDIT-TC-0001:-YILwHAZ")
    @Test
    @DisplayName("rolls back user mutation when synchronous audit persistence fails")
    void shouldRollBackUserMutationWhenAuditPersistenceFails() {
        // Arrange
        UUID userId = this.insertUser();
        UUID roleId = this.insertRole();
        this.installAuditInsertFailure();

        try {
            // Act + Assert
            assertThatThrownBy(() ->
                AuditContexts.run(
                    AuditContext.system(
                        "integration-fixture",
                        AuditExecutor.test("web-test"),
                        AuditCause.test("role-rollback")
                    ),
                    () -> this.users.setRoles(userId, Set.of(roleId))
                )
            ).isInstanceOf(RuntimeException.class);
            assertThat(this.bindingCount(userId)).isZero();
            assertThat(this.auditCount(userId)).isZero();
        } finally {
            this.removeAuditInsertFailure();
        }
    }

    /**
     * Verifies that sensitive credential values never reach persisted audit data.
     *
     * Given: managed reconciliation initializes a missing User credential with a secret hash.
     * Expect: the synchronous audit row marks passwordHash as sensitive without persisting the hash value.
     */
    @Test
    @DisplayName("redacts sensitive values from synchronous audit persistence")
    void shouldRedactSensitiveValueWhenManagedCredentialChanges() {
        // Arrange
        String username = "sensitive-" + UUID.randomUUID();
        UUID userId = this.insertUser(username);
        String secretHash = "{bcrypt}sensitive-test-hash";

        // Act
        AuditContexts.run(
            AuditContext.system(
                "integration-test",
                AuditExecutor.test("web-test"),
                AuditCause.test("credential-change")
            ),
            () -> this.provisioning.reconcileUser(username, secretHash, Set.of(), "Audit", "Test", Set.of(), Set.of())
        );

        // Assert
        assertThat(
            this.jdbc.queryForList(
                "select actor_id, changes_json from audit_logs where entity_type = 'user' and entity_id = ?",
                userId.toString()
            )
        )
            .singleElement()
            .satisfies(row -> {
                assertThat(row.get("actor_id")).isEqualTo(AuditActor.system("integration-test").id());
                assertThat(Objects.requireNonNull(row.get("changes_json")).toString())
                    .contains("passwordHash")
                    .doesNotContain(secretHash);
            });
    }

    /**
     * Verifies that missing attribution fails the whole managed User mutation transaction.
     *
     * Given: an existing User and a managed profile change without any trusted context.
     * Expect: a clear attribution error and no persisted mutation or audit event.
     */
    @Test
    @DisplayName("rolls back managed updates when the execution actor is missing")
    void shouldRollbackManagedUpdateWhenActorIsMissing() {
        // Arrange
        String username = "actor-missing-" + UUID.randomUUID();
        UUID userId = this.insertUser(username);

        // Act + Assert
        assertThatThrownBy(() ->
            this.provisioning.reconcileUser(username, null, Set.of(), "Changed", "Test", Set.of(), Set.of())
        )
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("requires an explicit AuditContext");
        assertThat(this.users.require(userId).firstName()).isEqualTo("Audit");
        assertThat(this.auditCount(userId)).isZero();
    }

    /**
     * Verifies that an unchanged User operation creates no misleading audit record.
     *
     * Given: an existing User with no direct Roles and a request for the same empty set.
     * Expect: the service returns successfully without appending an audit row.
     */
    @Tag("testcase:AUDIT-TC-0004:FxDGw30k")
    @Test
    @DisplayName("does not append audit for a no-op user mutation")
    void shouldNotAppendAuditWhenUserMutationIsNoOp() {
        // Arrange
        UUID userId = this.insertUser();

        // Act
        this.users.setRoles(userId, Set.of());

        // Assert
        assertThat(this.auditCount(userId)).isZero();
    }

    /**
     * Verifies that mutation locking is scoped to one User instead of serializing all Users.
     *
     * Given: User A is held by a PostgreSQL row lock while User A and User B mutations are submitted concurrently.
     * Expect: User A waits for its row lock, User B completes independently, then User A completes after release.
     */
    @Test
    @DisplayName("serializes mutations per user row without globally blocking other users")
    void shouldSerializeOnlySameUserWhenUserRowIsLocked() throws Exception {
        // Arrange
        UUID firstUser = this.insertUser();
        UUID secondUser = this.insertUser();
        UUID firstRole = this.insertRole();
        UUID secondRole = this.insertRole();
        CountDownLatch locked = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);

        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            Future<?> lockHolder = executor.submit(() -> this.holdUserLock(firstUser, locked, release));
            assertThat(locked.await(5, SECONDS)).isTrue();

            Future<?> blockedMutation = executor.submit(() ->
                AuditContexts.run(
                    AuditContext.system(
                        "integration-fixture",
                        AuditExecutor.test("web-test"),
                        AuditCause.test("blocking-role-mutation")
                    ),
                    () -> this.users.setRoles(firstUser, Set.of(firstRole))
                )
            );
            Future<?> independentMutation = executor.submit(() ->
                AuditContexts.run(
                    AuditContext.system(
                        "integration-fixture",
                        AuditExecutor.test("web-test"),
                        AuditCause.test("independent-role-mutation")
                    ),
                    () -> this.users.setRoles(secondUser, Set.of(secondRole))
                )
            );

            // Act + Assert
            independentMutation.get(5, SECONDS);
            assertThatThrownBy(() -> blockedMutation.get(250, MILLISECONDS)).isInstanceOf(TimeoutException.class);
            assertThat(this.bindingCount(firstUser)).isZero();
            assertThat(this.bindingCount(secondUser)).isOne();

            release.countDown();
            lockHolder.get(5, SECONDS);
            blockedMutation.get(5, SECONDS);
        }

        assertThat(this.bindingCount(firstUser)).isOne();
        assertThat(this.auditCount(firstUser)).isOne();
        assertThat(this.auditCount(secondUser)).isOne();
    }

    private void holdUserLock(UUID userId, CountDownLatch locked, CountDownLatch release) {
        new TransactionTemplate(this.transactions).executeWithoutResult(status -> {
            this.jdbc.queryForObject("select id from users where id = ? for update", UUID.class, userId);
            locked.countDown();
            try {
                assertThat(release.await(5, SECONDS)).isTrue();
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException("Interrupted while holding User row lock", exception);
            }
        });
    }

    private UUID insertUser() {
        UUID id = UUID.randomUUID();
        return this.insertUser("audit-" + id, id);
    }

    private UUID insertUser(String username) {
        return this.insertUser(username, UUID.randomUUID());
    }

    private UUID insertUser(String username, UUID id) {
        this.jdbc.update(
            "insert into users (id, username, first_name, last_name, status) values (?, ?, 'Audit', 'Test', 'ACTIVE')",
            id,
            username
        );
        return id;
    }

    private UUID insertRole() {
        UUID id = UUID.randomUUID();
        this.jdbc.update(
            """
            insert into roles (id, access_scope_id, access_scope_type, code, display_name)
            values (?, ?, 'INSTANCE', ?, 'Audit role')
            """,
            id,
            AccessScope.INSTANCE.id(),
            "audit_" + id.toString().replace("-", "")
        );
        return id;
    }

    private int bindingCount(UUID userId) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select count(*) from subject_role_bindings where subject_type = 'identity:user' and subject_id = ?",
                Integer.class,
                userId
            )
        );
    }

    private int auditCount(UUID userId) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select count(*) from audit_logs where entity_type = 'user' and entity_id = ?",
                Integer.class,
                userId.toString()
            )
        );
    }

    private void installAuditInsertFailure() {
        this.jdbc.execute(
            """
            create or replace function fail_audit_log_insert() returns trigger as $$
            begin
                raise exception 'forced synchronous audit persistence failure';
            end;
            $$ language plpgsql
            """
        );
        this.jdbc.execute(
            """
            create trigger fail_audit_log_insert
            before insert on audit_logs
            for each row execute function fail_audit_log_insert()
            """
        );
    }

    private void removeAuditInsertFailure() {
        this.jdbc.execute("drop trigger if exists fail_audit_log_insert on audit_logs");
        this.jdbc.execute("drop function if exists fail_audit_log_insert()");
    }
}
