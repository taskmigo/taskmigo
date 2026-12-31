package io.taskmigo.organization.application.api;

import java.util.UUID;

/// Follows the end of a participation with what depends on it, in the transaction that ends it. The Project is locked.
public interface ProjectParticipationListener {
    void participationEnded(UUID projectId, UUID organizationId);
}
