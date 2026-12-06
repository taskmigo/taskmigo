package io.taskmigo.migration.install;

import io.taskmigo.migration.MigrationPlan;
import java.util.UUID;

/// Carries the validated plan and newly provisioned System User for first-install initializers.
public record InstallationContext(MigrationPlan plan, UUID systemUserId, boolean initFirstTicket) {}
