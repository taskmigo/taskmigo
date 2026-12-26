package io.taskmigo.organization.application;

import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.domain.ProjectKey;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Reads Project identities within their parent Organization.
public interface ProjectStore {
    Optional<Project> find(UUID organizationId, UUID projectId);

    Optional<Project> findByKey(UUID organizationId, ProjectKey key);

    List<Project> list(UUID organizationId);
}
