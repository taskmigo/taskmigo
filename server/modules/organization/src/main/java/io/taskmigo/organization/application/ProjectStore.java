package io.taskmigo.organization.application;

import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.domain.ProjectKey;
import io.taskmigo.organization.model.ProjectInvitation;
import io.taskmigo.organization.model.ProjectOrganizations;
import io.taskmigo.organization.model.ProjectRole;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Persists Projects and the Organizations that take part in them.
public interface ProjectStore {
    /// Returns the Project when the Organization takes part in it.
    Optional<Project> find(UUID organizationId, UUID projectId);

    Optional<Project> findById(UUID projectId);

    /// Returns the Project with this key among those in which the Organization takes part.
    Optional<Project> findByKey(UUID organizationId, ProjectKey key);

    /// Returns the Projects in which the Organization takes part, ordered by key.
    List<Project> list(UUID organizationId);

    /// Returns the Projects in which at least one of the Organizations takes part, in no particular order.
    List<Project> listOf(Collection<UUID> organizationIds);

    /// Returns a page of those Projects by name, narrowed to those whose name or key contains the search text.
    OffsetPage<Project> search(Collection<UUID> organizationIds, @Nullable String search, int page, int perPage);

    /// Returns every Project.
    List<Project> listAll();

    /// Returns those of the Projects that exist, in no particular order.
    List<Project> listAmong(Collection<UUID> projectIds);

    /// Reads a Project by the Organization in which it was created and keeps it, and the Organizations that take part
    /// in it, as they are until this transaction ends.
    Optional<Project> lockForWork(UUID originOrganizationId, UUID projectId);

    /// Reads a Project after waiting for everything that keeps it as it is, to change it.
    Optional<Project> lockForChange(UUID projectId);

    /// Stores a new Project with its first owner. A key that the Organization uses already is reported as a conflict.
    Project insert(Project project);

    /// Stores the name and archive state of an existing Project.
    void update(Project project);

    ProjectOrganizations organizations(UUID projectId);

    Map<UUID, ProjectOrganizations> organizations(Collection<UUID> projectIds);

    /// Adds an Organization. A key that it uses already in another Project is reported as a conflict.
    void add(Project project, UUID organizationId, ProjectRole role);

    void changeRole(UUID projectId, UUID organizationId, ProjectRole role);

    void remove(UUID projectId, UUID organizationId);

    Optional<ProjectInvitation> invitation(UUID invitationId);

    List<ProjectInvitation> invitationsOfProject(UUID projectId);

    List<ProjectInvitation> invitationsOfOrganization(UUID organizationId);

    void insertInvitation(ProjectInvitation invitation);

    void deleteInvitation(ProjectInvitation invitation);
}
