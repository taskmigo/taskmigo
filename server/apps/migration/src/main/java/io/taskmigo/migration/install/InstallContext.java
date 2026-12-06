package io.taskmigo.migration.install;

import java.util.UUID;

/// Supplies the newly provisioned System User as the actor for first-install steps.
public record InstallContext(UUID systemUserId) {}
