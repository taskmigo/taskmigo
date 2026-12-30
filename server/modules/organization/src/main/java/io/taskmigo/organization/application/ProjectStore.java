package io.taskmigo.organization.application;

import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.domain.ProjectKey;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Persists Projects within their parent Organization.
public interface ProjectStore {
    Optional<Project> find(UUID organizationId, UUID projectId);

    Optional<Project> findByKey(UUID organizationId, ProjectKey key);

    List<Project> list(UUID organizationId);

    /// Returns the Projects of every Organization, ordered by Organization and key.
    List<Project> listAll();

    /// Returns those of the Projects that exist, in no particular order.
    List<Project> listAmong(Collection<UUID> projectIds);

    /// Reads a Project and keeps it from being archived until this transaction ends.
    Optional<Project> lockForWork(UUID organizationId, UUID projectId);

    /// Reads a Project after waiting for everything that keeps it as it is, to change it.
    Optional<Project> lockForChange(UUID organizationId, UUID projectId);

    /// Stores a new Project. A key that the Organization uses already is reported as a conflict.
    Project insert(Project project);

    /// Stores the name and archive state of an existing Project.
    void update(Project project);
}
