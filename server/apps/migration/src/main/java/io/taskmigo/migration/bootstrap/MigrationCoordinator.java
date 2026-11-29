package io.taskmigo.migration.bootstrap;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.migration.install.InstallationContext;
import io.taskmigo.migration.install.Installer;
import io.taskmigo.migration.installation.InstallationPlan;
import io.taskmigo.migration.reconciliation.ManagedReconciliation;
import io.taskmigo.migration.state.MigrationHistory;
import io.taskmigo.migration.upgrade.UpgradeContext;
import io.taskmigo.migration.upgrade.Upgrader;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/// Selects installation or upgrade within the shared transaction and retry boundary.
@Component
public final class MigrationCoordinator {

    private static final int MAX_RECONCILIATION_ATTEMPTS = 3;

    private final ManagedReconciliation resources;
    private final Installer installer;
    private final Upgrader upgrader;
    private final MigrationHistory history;
    private final TransactionTemplate transactions;

    MigrationCoordinator(
        ManagedReconciliation resources,
        Installer installer,
        Upgrader upgrader,
        MigrationHistory history,
        PlatformTransactionManager transactionManager
    ) {
        this.resources = resources;
        this.installer = installer;
        this.upgrader = upgrader;
        this.history = history;
        this.transactions = new TransactionTemplate(transactionManager);
        this.transactions.setIsolationLevel(TransactionDefinition.ISOLATION_SERIALIZABLE);
    }

    public void migrate(InstallationPlan plan, boolean initFirstTicket) {
        this.resources.validate(plan);
        AuditContexts.run(
            AuditContext.system(
                "taskmigo-migration",
                AuditExecutor.migration("migration"),
                AuditCause.installation("startup")
            ),
            () -> this.reconcile(plan, initFirstTicket)
        );
    }

    private void reconcile(InstallationPlan plan, boolean initFirstTicket) {
        for (int attempt = 1; ; attempt++) {
            try {
                this.transactions.executeWithoutResult(status -> {
                    boolean installed = this.history.isInstalled();
                    var createdSystemUser = this.resources.reconcile(plan);
                    if (!installed && createdSystemUser.isPresent()) {
                        this.installer.install(
                            new InstallationContext(plan, createdSystemUser.orElseThrow(), initFirstTicket)
                        );
                        this.upgrader.baseline();
                    } else {
                        this.upgrader.upgrade(new UpgradeContext(plan));
                    }
                    if (!installed) {
                        this.history.recordInstallation();
                    }
                });
                return;
            } catch (TransientDataAccessException | DataIntegrityViolationException exception) {
                if (attempt == MAX_RECONCILIATION_ATTEMPTS) {
                    throw exception;
                }
            }
        }
    }
}
