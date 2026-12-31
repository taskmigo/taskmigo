package io.taskmigo.organization.application.api;

import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.organization.model.ProjectOrganizations;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Reads Project identity and parent relationships without implying authorization to Project-owned resources.
public interface ProjectService {
    Optional<ProjectInfo> find(UUID organizationId, UUID projectId);

    Optional<ProjectInfo> findByKey(UUID organizationId, String key);

    List<ProjectInfo> list(UUID organizationId);

    /// Returns the Projects in which at least one of the Organizations takes part, in no particular order.
    List<ProjectInfo> listOf(Collection<UUID> organizationIds);

    /// Returns a page of those Projects by name, narrowed to those whose name or key contains the search text.
    OffsetPage<ProjectInfo> search(Collection<UUID> organizationIds, @Nullable String search, int page, int perPage);

    /// Returns every Project, to decide which of them a User may open.
    List<ProjectInfo> listAll();

    /// Returns those of the Projects that exist, when only they can be open to the User.
    List<ProjectInfo> listAmong(Collection<UUID> projectIds);

    /// Returns the Organizations that take part in each of the Projects, with their roles.
    Map<UUID, ProjectOrganizations> organizations(Collection<UUID> projectIds);
}
