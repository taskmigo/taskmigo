package io.taskmigo.migration.install;

/// Initializes ordinary data once during the managed installation transaction.
///
/// Initializers are discovered as Spring beans and participate in the same transaction, audit context,
/// and retry boundary as managed provisioning. Declare an order only when another initializer is a dependency.
public interface InstallationStep {
    void execute(InstallationContext context);
}
