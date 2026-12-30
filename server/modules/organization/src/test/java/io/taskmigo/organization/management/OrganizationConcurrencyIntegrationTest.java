package io.taskmigo.organization.management;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.api.OrganizationAccessSetup;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.OrganizationManagementService;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectAccessSetup;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.organization.provisioning.application.api.OrganizationProvisioningService;
import io.taskmigo.testing.postgres.ResettablePostgresTest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletionService;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorCompletionService;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.persistence.autoconfigure.EntityScan;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.ComponentScan.Filter;
import org.springframework.context.annotation.FilterType;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.test.context.TestConstructor;
import org.springframework.transaction.support.TransactionTemplate;

@ResettablePostgresTest
@SpringBootTest(classes = OrganizationConcurrencyIntegrationTest.TestApplication.class)
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@Tag("feature/audit")
@Tag("feature/organizations")
class OrganizationConcurrencyIntegrationTest {

    /// Every audited change, also of a transaction that fails later.
    private static final List<String> RECORDED = new CopyOnWriteArrayList<>();

    private final OrganizationManagementService management;
    private final OrganizationService organizations;
    private final WorkOwnershipService ownership;
    private final OrganizationProvisioningService provisioning;
    private final TransactionTemplate transactions;

    OrganizationConcurrencyIntegrationTest(
        OrganizationManagementService management,
        OrganizationService organizations,
        WorkOwnershipService ownership,
        OrganizationProvisioningService provisioning,
        TransactionTemplate transactions
    ) {
        this.management = management;
        this.organizations = organizations;
        this.ownership = ownership;
        this.provisioning = provisioning;
        this.transactions = transactions;
    }

    @BeforeEach
    void installDefaultOrganization() {
        this.provisioning.ensureDefaultOrganization();
    }

    /**
     * Verifies that two moves cannot form a cycle together.
     *
     * Given: two roots, and an uncommitted move of the first below the second.
     * Expect: moving the second below the first waits, is refused once the first move is stored, and records nothing.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:WORKSPACE-AC-0006")
    @DisplayName("refuses the second of two moves that would form a cycle")
    @Tag("testcase:AUDIT-TC-0026:o6JavUIp")
    @Tag("testcase:WORKSPACE-TC-0105:YIBk-EUZ")
    @Tag("testcase:WORKSPACE-TC-0107:jNg8TCDt")
    void shouldRefuseMoveWhenConcurrentMoveWouldFormCycle() throws Exception {
        // Arrange
        UUID first = this.organization("first", null);
        UUID second = this.organization("second", null);
        RECORDED.clear();

        // Act
        DomainFailureType refused = this.secondOf(
            () -> this.management.move(first, second),
            () -> this.management.move(second, first)
        );

        // Assert
        assertThat(refused).isEqualTo(DomainFailureType.CONFLICT);
        assertThat(this.parents()).containsEntry("first", second.toString()).containsEntry("second", "none");
        assertThat(RECORDED).containsExactly("UPDATE " + first);
    }

    /**
     * Verifies that two moves cannot build a sixth level together.
     *
     * Given: chains of three, two and one, and an uncommitted move of the second chain below the first.
     * Expect: moving the third chain below the end of the second is refused, because it would be on level six.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0003")
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses the second of two moves that would build a sixth level")
    @Tag("testcase:WORKSPACE-TC-0107:jNg8TCDt")
    void shouldRefuseMoveWhenConcurrentMoveMadeParentDeeper() throws Exception {
        // Arrange
        UUID third = this.organization("a3", this.organization("a2", this.organization("a1", null)));
        UUID middle = this.organization("b1", null);
        UUID end = this.organization("b2", middle);
        UUID last = this.organization("c1", null);

        // Act
        DomainFailureType refused = this.secondOf(
            () -> this.management.move(middle, third),
            () -> this.management.move(last, end)
        );

        // Assert
        assertThat(refused).isEqualTo(DomainFailureType.CONFLICT);
        assertThat(this.parents()).containsEntry("b1", third.toString()).containsEntry("c1", "none");
    }

    /**
     * Verifies that nothing becomes active below an Organization that is being archived.
     *
     * Given: three Organizations, one of them with an archived child, whose archiving is not yet stored.
     * Expect: a new child, a move below it and the restore of the archived child are all refused afterwards.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:WORKSPACE-FR-0004")
    @DisplayName("refuses an active child below an Organization that is being archived")
    @Tag("testcase:WORKSPACE-TC-0107:jNg8TCDt")
    void shouldRefuseChildWhenParentIsArchivedConcurrently() throws Exception {
        // Arrange
        UUID forCreate = this.organization("for-create", null);
        UUID forMove = this.organization("for-move", null);
        UUID other = this.organization("other", null);
        UUID forRestore = this.organization("for-restore", null);
        UUID child = this.organization("child", forRestore);
        this.management.archive(child);

        // Act
        List<@Nullable DomainFailureType> refused = new ArrayList<>();
        refused.add(
            this.secondOf(
                () -> this.management.archive(forCreate),
                () -> this.management.create("new", "New", forCreate, List.of())
            )
        );
        refused.add(this.secondOf(() -> this.management.archive(forMove), () -> this.management.move(other, forMove)));
        refused.add(this.secondOf(() -> this.management.archive(forRestore), () -> this.management.restore(child)));

        // Assert
        assertThat(refused).containsOnly(DomainFailureType.CONFLICT).hasSize(3);
        assertThat(this.organizations.findByKey("new")).isEmpty();
        assertThat(this.parents()).containsEntry("other", "none");
        assertThat(this.organizations.find(child).orElseThrow().active()).isFalse();
    }

    /**
     * Verifies that only one of two Organizations gets a key.
     *
     * Given: an uncommitted new Organization, and another request for the same key.
     * Expect: the other request is told about the conflict and one Organization has the key.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @DisplayName("gives a key to one of two Organizations created at once")
    @Tag("testcase:WORKSPACE-TC-0110:HLRLA_hL")
    void shouldRefuseKeyWhenConcurrentCreateTookIt() throws Exception {
        // Act
        DomainFailureType refused = this.secondOf(
            () -> this.management.create("acme", "First", null, List.of()),
            () -> this.management.create("ACME ", "Second", null, List.of())
        );

        // Assert
        assertThat(refused).isEqualTo(DomainFailureType.CONFLICT);
        assertThat(this.organizations.findByKey("acme").orElseThrow().name()).isEqualTo("First");
    }

    /**
     * Verifies that work that is being saved keeps its Organization active.
     *
     * Given: a transaction that was allowed to change work and is not finished.
     * Expect: archiving waits until that transaction ends and then succeeds, while other work is still accepted.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @DisplayName("archives only after the work that is being saved")
    @Tag("testcase:WORKSPACE-TC-0123:2w-KRxc7")
    void shouldWaitForWorkWhenOrganizationIsArchived() throws Exception {
        // Arrange
        UUID id = this.organization("busy", null);
        OwnershipContext owner = OwnershipContext.organization(id);

        // Act
        DomainFailureType archived = this.secondOf(
            () -> {
                this.ownership.requireWritable(owner);
                return this.inOtherTransaction(() -> this.ownership.requireWritable(owner));
            },
            () -> this.management.archive(id)
        );

        // Assert
        assertThat(archived).isNull();
        assertThat(this.organizations.find(id).orElseThrow().active()).isFalse();
    }

    /**
     * Verifies that no work is accepted once an Organization is archived.
     *
     * Given: an archiving that is not yet stored, and work that starts in the meantime.
     * Expect: the work waits and is refused.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @DisplayName("refuses work that started while its Organization was being archived")
    @Tag("testcase:WORKSPACE-TC-0123:2w-KRxc7")
    void shouldRefuseWorkWhenArchivingFinishesFirst() throws Exception {
        // Arrange
        UUID id = this.organization("closing", null);
        OwnershipContext owner = OwnershipContext.organization(id);

        // Act
        DomainFailureType refused = this.secondOf(
            () -> this.management.archive(id),
            () -> {
                this.ownership.requireWritable(owner);
                return owner;
            }
        );

        // Assert
        assertThat(refused).isEqualTo(DomainFailureType.CONFLICT);
        assertThat(this.ownership.isWritable(owner)).isFalse();
    }

    /// Runs the second change while the first one is made but not committed.
    ///
    /// Returns why the second change was refused, or null when it succeeded. It fails when the second one does not wait.
    private @Nullable DomainFailureType secondOf(Callable<?> first, Callable<?> second) throws Exception {
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            CompletionService<Object> completed = new ExecutorCompletionService<>(executor);
            Future<Object> waiting = Objects.requireNonNull(
                this.transactions.execute(_ -> {
                    call(first);
                    Future<Object> started = completed.submit(() ->
                        Objects.requireNonNull(this.transactions.execute(_ -> call(second)))
                    );
                    assertThat(poll(completed)).as("the second change must wait").isNull();
                    return started;
                })
            );
            waiting.get(30, TimeUnit.SECONDS);
            return null;
        } catch (ExecutionException failure) {
            assertThat(failure.getCause()).isInstanceOf(OrganizationException.class);
            return ((OrganizationException) Objects.requireNonNull(failure.getCause())).type();
        }
    }

    private static @Nullable Future<Object> poll(CompletionService<Object> completed) {
        try {
            return completed.poll(500, TimeUnit.MILLISECONDS);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(interrupted);
        }
    }

    private static @Nullable Object call(Callable<?> change) {
        try {
            return change.call();
        } catch (RuntimeException refused) {
            throw refused;
        } catch (Exception failure) {
            throw new IllegalStateException(failure);
        }
    }

    private Object inOtherTransaction(Runnable work) throws Exception {
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            return executor
                .submit(() -> {
                    this.transactions.executeWithoutResult(_ -> work.run());
                    return true;
                })
                .get(30, TimeUnit.SECONDS);
        }
    }

    private UUID organization(String key, @Nullable UUID parentId) {
        return this.management.create(key, key, parentId, List.of()).id();
    }

    private Map<String, String> parents() {
        return this.organizations
            .list()
            .stream()
            .collect(
                Collectors.toMap(OrganizationInfo::key, organization ->
                    organization.parentId() == null ? "none" : organization.parentId().toString()
                )
            );
    }

    @SpringBootConfiguration
    @EnableAutoConfiguration
    @EntityScan(basePackages = "io.taskmigo.organization")
    @EnableJpaRepositories(basePackages = "io.taskmigo.organization")
    @ComponentScan(
        basePackages = "io.taskmigo.organization",
        excludeFilters = @Filter(type = FilterType.ANNOTATION, classes = SpringBootConfiguration.class)
    )
    static class TestApplication {

        @Bean
        AuditRecorder auditRecorder() {
            return (_, entityId, operation, _) -> RECORDED.add(operation + " " + entityId);
        }

        @Bean
        OrganizationAccessSetup organizationAccessSetup() {
            return (_, _) -> {};
        }

        @Bean
        ProjectAccessSetup projectAccessSetup() {
            return (_, _, _) -> {};
        }
    }
}
