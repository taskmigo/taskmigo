package io.taskmigo.organization.application;

import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.domain.ProjectKey;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.organization.model.ProjectOrganizations;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Provides Project identity queries constrained by the Organizations that take part.
@Transactional(readOnly = true)
public class DefaultProjectService implements ProjectService {

    private final ProjectStore projects;

    public DefaultProjectService(ProjectStore projects) {
        this.projects = projects;
    }

    @Override
    public Optional<ProjectInfo> find(UUID organizationId, UUID projectId) {
        return this.projects.find(organizationId, projectId).map(DefaultProjectService::info);
    }

    @Override
    public Optional<ProjectInfo> findByKey(UUID organizationId, String key) {
        return this.projects.findByKey(organizationId, ProjectKey.of(key)).map(DefaultProjectService::info);
    }

    @Override
    public List<ProjectInfo> list(UUID organizationId) {
        return this.projects.list(organizationId).stream().map(DefaultProjectService::info).toList();
    }

    @Override
    public List<ProjectInfo> listOf(Collection<UUID> organizationIds) {
        return this.projects.listOf(organizationIds).stream().map(DefaultProjectService::info).toList();
    }

    @Override
    public OffsetPage<ProjectInfo> search(
        Collection<UUID> organizationIds,
        @Nullable String search,
        int page,
        int perPage
    ) {
        OffsetPage<Project> found = this.projects.search(organizationIds, search, page, perPage);
        return new OffsetPage<>(
            found.items().stream().map(DefaultProjectService::info).toList(),
            found.totalItems(),
            found.totalPages()
        );
    }

    @Override
    public List<ProjectInfo> listAll() {
        return this.projects.listAll().stream().map(DefaultProjectService::info).toList();
    }

    @Override
    public List<ProjectInfo> listAmong(Collection<UUID> projectIds) {
        return this.projects.listAmong(projectIds).stream().map(DefaultProjectService::info).toList();
    }

    @Override
    public Map<UUID, ProjectOrganizations> organizations(Collection<UUID> projectIds) {
        return this.projects.organizations(projectIds);
    }

    static ProjectInfo info(Project project) {
        return new ProjectInfo(
            project.id(),
            project.organizationId(),
            project.key().value(),
            project.name(),
            project.createdAt(),
            project.archivedAt()
        );
    }
}
