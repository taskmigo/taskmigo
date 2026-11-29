package io.taskmigo.migration;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.migration.history.MigrationHistory;
import io.taskmigo.migration.install.InstallationContext;
import io.taskmigo.migration.install.InstallationStep;
import io.taskmigo.migration.reconciliation.Reconciler;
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

    private final Reconciler reconciler;
    private final List<InstallationStep> installationSteps;
    private final UpgradeExecutor upgrades;
    private final MigrationHistory history;
    private final TransactionTemplate transactions;

    MigrationPipeline(
        Reconciler reconciler,
        List<InstallationStep> installationSteps,
        UpgradeExecutor upgrades,
        MigrationHistory history,
        PlatformTransactionManager transactionManager
    ) {
        this.reconciler = reconciler;
        this.installationSteps = List.copyOf(installationSteps);
        this.upgrades = upgrades;
        this.history = history;
        this.transactions = new TransactionTemplate(transactionManager);
        this.transactions.setIsolationLevel(TransactionDefinition.ISOLATION_SERIALIZABLE);
    }

    public void migrate(MigrationPlan plan, boolean initFirstTicket) {
        this.reconciler.validate(plan);
        AuditContexts.run(
            AuditContext.system(
                "taskmigo-migration",
                AuditExecutor.migration("migration"),
                AuditCause.installation("startup")
            ),
            () -> this.migrateWithRetry(plan, initFirstTicket)
        );
    }

    private void migrateWithRetry(MigrationPlan plan, boolean initFirstTicket) {
        for (int attempt = 1; ; attempt++) {
            try {
                this.transactions.executeWithoutResult(status -> this.executePipeline(plan, initFirstTicket));
                return;
            } catch (TransientDataAccessException | DataIntegrityViolationException exception) {
                if (attempt == MAX_MIGRATION_ATTEMPTS) {
                    throw exception;
                }
            }
        }
    }

    /// The complete data migration flow. Flyway has already applied the schema.
    private void executePipeline(MigrationPlan plan, boolean initFirstTicket) {
        boolean installed = this.history.isInstalled();
        var createdSystemUser = this.reconciler.reconcile(plan);
        if (!installed && createdSystemUser.isPresent()) {
            var context = new InstallationContext(plan, createdSystemUser.orElseThrow(), initFirstTicket);
            this.installationSteps.forEach(step -> step.execute(context));
            this.upgrades.baseline();
        } else {
            this.upgrades.executePending(plan);
        }
        if (!installed) {
            this.history.recordInstallation();
        }
    }
}
