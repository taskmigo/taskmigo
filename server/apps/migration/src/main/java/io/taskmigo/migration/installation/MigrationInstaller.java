package io.taskmigo.migration.installation;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/// Runs the complete one-shot installation reconciliation.
@Component
public final class MigrationInstaller {

    private static final int MAX_RECONCILIATION_ATTEMPTS = 3;

    private final ManagedResourceReconciler resources;
    private final InternalClientReconciler clients;
    private final TransactionTemplate transactions;
    private final List<InstallationInitializer> initializers;

    MigrationInstaller(
        ManagedResourceReconciler resources,
        InternalClientReconciler clients,
        PlatformTransactionManager transactionManager,
        List<InstallationInitializer> initializers
    ) {
        this.resources = resources;
        this.clients = clients;
        this.initializers = List.copyOf(initializers);
        this.transactions = new TransactionTemplate(transactionManager);
        this.transactions.setIsolationLevel(TransactionDefinition.ISOLATION_SERIALIZABLE);
    }

    public void install(InstallationPlan plan, boolean initFirstTicket) {
        this.resources.validate(plan);
        this.clients.validate(plan.clients());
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
                    var createdSystemUser = this.resources.reconcile(plan);
                    this.clients.reconcile(plan.clients());
                    createdSystemUser.ifPresent(userId -> {
                        var context = new InstallationContext(plan, userId, initFirstTicket);
                        this.initializers.forEach(initializer -> initializer.initialize(context));
                    });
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
