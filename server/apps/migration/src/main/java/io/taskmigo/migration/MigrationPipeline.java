package io.taskmigo.migration;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.migration.history.InstallationStateStore;
import io.taskmigo.migration.history.ProductVersion;
import io.taskmigo.migration.install.InstallStep;
import io.taskmigo.migration.reconciliation.ReconciliationExecutor;
import io.taskmigo.migration.reconciliation.accessscope.AccessScopeReconciler;
import io.taskmigo.migration.upgrade.UpgradeExecutor;
import java.util.List;
import java.util.Objects;
import org.springframework.boot.info.BuildProperties;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/// Start here to understand the migration flow: reconcile, install or upgrade, set up access scopes, then record
/// history.
@Component
public final class MigrationPipeline {

    private static final int MAX_MIGRATION_ATTEMPTS = 3;

    private final ReconciliationExecutor reconciliation;
    private final List<InstallStep> installationSteps;
    private final UpgradeExecutor upgrades;
    private final AccessScopeReconciler accessScopes;
    private final InstallationStateStore installation;
    private final ProductVersion buildVersion;
    private final TransactionTemplate transactions;

    MigrationPipeline(
        ReconciliationExecutor reconciliation,
        List<InstallStep> installationSteps,
        UpgradeExecutor upgrades,
        AccessScopeReconciler accessScopes,
        InstallationStateStore installation,
        BuildProperties build,
        PlatformTransactionManager transactionManager
    ) {
        this.reconciliation = reconciliation;
        this.installationSteps = List.copyOf(installationSteps);
        this.upgrades = upgrades;
        this.accessScopes = accessScopes;
        this.installation = installation;
        this.buildVersion = ProductVersion.parse(Objects.requireNonNull(build.getVersion()));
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
        var installed = this.installation.installedVersion();
        if (installed.isPresent() && installed.orElseThrow().compareTo(this.buildVersion) > 0) {
            throw new IllegalStateException("Cannot migrate to an older Taskmigo version");
        }

        this.reconciliation.reconcile();

        if (installed.isPresent()) {
            this.upgrades.executePending();
        } else {
            this.installationSteps.forEach(InstallStep::execute);
            this.upgrades.baseline();
        }
        this.accessScopes.reconcile();
        this.installation.record(this.buildVersion);
    }
}
