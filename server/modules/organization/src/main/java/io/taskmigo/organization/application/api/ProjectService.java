package io.taskmigo.organization.application.api;

import io.taskmigo.organization.model.ProjectInfo;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Reads Project identity and parent relationships without implying authorization to Project-owned resources.
public interface ProjectService {
    Optional<ProjectInfo> find(UUID organizationId, UUID projectId);

    Optional<ProjectInfo> findByKey(UUID organizationId, String key);

    List<ProjectInfo> list(UUID organizationId);

    /// Returns the Projects of every Organization, to decide which of them a User may open.
    List<ProjectInfo> listAll();

    /// Returns those of the Projects that exist, when only they can be open to the User.
    List<ProjectInfo> listAmong(Collection<UUID> projectIds);
}
