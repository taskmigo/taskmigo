package io.taskmigo.organization.persistence;

import io.taskmigo.organization.application.ProjectStore;
import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.domain.ProjectKey;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/// Adapts Project identity queries to parent-constrained Spring Data JPA operations.
@Repository
public class JpaProjectStore implements ProjectStore {

    private final JpaProjectRepository projects;

    JpaProjectStore(JpaProjectRepository projects) {
        this.projects = projects;
    }

    @Override
    public Optional<Project> find(UUID organizationId, UUID projectId) {
        return this.projects.findByOrganizationIdAndId(organizationId, projectId).map(ProjectEntity::toDomain);
    }

    @Override
    public Optional<Project> findByKey(UUID organizationId, ProjectKey key) {
        return this.projects.findByOrganizationIdAndKey(organizationId, key.value()).map(ProjectEntity::toDomain);
    }

    @Override
    public List<Project> list(UUID organizationId) {
        return this.projects
            .findAllByOrganizationIdOrderByKey(organizationId)
            .stream()
            .map(ProjectEntity::toDomain)
            .toList();
    }
}
