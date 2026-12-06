package io.taskmigo.migration;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.migration.history.InstallationStateResolver;
import io.taskmigo.migration.history.MigrationHistoryStore;
import io.taskmigo.migration.install.InstallStep;
import io.taskmigo.migration.reconciliation.ReconciliationExecutor;
import io.taskmigo.migration.upgrade.UpgradeExecutor;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/// Start here to understand the migration flow: reconcile, install or upgrade, then record history.
@Component
public final class MigrationPipeline {

    private static final int MAX_MIGRATION_ATTEMPTS = 3;

    private final InstallationStateResolver installationState;
    private final ReconciliationExecutor reconciliation;
    private final List<InstallStep> installationSteps;
    private final UpgradeExecutor upgrades;
    private final MigrationHistoryStore history;
    private final TransactionTemplate transactions;

    MigrationPipeline(
        InstallationStateResolver installationState,
        ReconciliationExecutor reconciliation,
        List<InstallStep> installationSteps,
        UpgradeExecutor upgrades,
        MigrationHistoryStore history,
        PlatformTransactionManager transactionManager
    ) {
        this.installationState = installationState;
        this.reconciliation = reconciliation;
        this.installationSteps = List.copyOf(installationSteps);
        this.upgrades = upgrades;
        this.history = history;
        this.transactions = new TransactionTemplate(transactionManager);
        this.transactions.setIsolationLevel(TransactionDefinition.ISOLATION_SERIALIZABLE);
    }

    public void migrate() {
        AuditContexts.run(
            AuditContext.system(
                "taskmigo-migration",
                AuditExecutor.migration("migration"),
                AuditCause.installation("startup")
            ),
            () -> this.migrateWithRetry()
        );
    }

    private void migrateWithRetry() {
        for (int attempt = 1; ; attempt++) {
            try {
                this.transactions.executeWithoutResult(status -> this.executePipeline());
                return;
            } catch (TransientDataAccessException | DataIntegrityViolationException exception) {
                if (attempt == MAX_MIGRATION_ATTEMPTS) {
                    throw exception;
                }
            }
        }
    }

    /// The complete data migration flow. Flyway has already applied the schema.
    private void executePipeline() {
        var state = this.installationState.resolve();

        this.reconciliation.reconcile();

        switch (state) {
            case FRESH -> {
                this.installationSteps.forEach(InstallStep::execute);
                this.upgrades.baseline();
            }
            case EXISTING -> this.upgrades.executePending();
        }

        this.history.recordInstallationIfNeeded();
    }
}
