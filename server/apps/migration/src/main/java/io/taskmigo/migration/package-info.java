/// Runs Taskmigo's one-shot database and data migration workflow.
/// Start with [MigrationPipeline] for the complete data migration execution order.
@ApplicationModule(
    allowedDependencies = {
        "foundation",
        "audit :: context",
        "authorization :: core",
        "authorization :: object",
        "authorization :: object-target-resolution",
        "authorization :: provisioning",
        "authorization :: provisioning-use-cases",
        "authorization :: role",
        "authorization :: statement",
        "identity :: provisioning",
        "identity :: provisioning-use-cases",
        "identity :: user",
        "identity :: user-use-cases",
        "identity :: group",
        "organization :: organization-model",
        "organization :: default-organization-provisioning",
        "ticket :: ticket-use-cases",
        "ticket :: ticket-type-use-cases",
        "ticket :: ticket-field-use-cases",
    }
)
@NullMarked
package io.taskmigo.migration;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
