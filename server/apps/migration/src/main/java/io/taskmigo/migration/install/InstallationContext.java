package io.taskmigo.migration.install;

import io.taskmigo.migration.installation.InstallationPlan;
import java.util.UUID;

/// Carries the validated plan and newly provisioned System User for first-install initializers.
public record InstallationContext(InstallationPlan plan, UUID systemUserId, boolean initFirstTicket) {}
