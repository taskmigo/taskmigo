package io.taskmigo.organization.application.api;

import io.taskmigo.organization.model.ProjectInfo;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Reads Project identity and parent relationships without implying authorization to Project-owned resources.
public interface ProjectService {
    Optional<ProjectInfo> find(UUID organizationId, UUID projectId);

    Optional<ProjectInfo> findByKey(UUID organizationId, String key);

    List<ProjectInfo> list(UUID organizationId);
}
