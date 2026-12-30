package io.taskmigo.organization.persistence;

import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.ProjectStore;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.domain.ProjectKey;
import jakarta.persistence.EntityManager;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.stereotype.Repository;

/// Adapts Project storage to parent-constrained Spring Data JPA operations.
@Repository
public class JpaProjectStore implements ProjectStore {

    private static final String UNIQUE_VIOLATION = "23505";

    private final JpaProjectRepository projects;
    private final EntityManager entityManager;

    JpaProjectStore(JpaProjectRepository projects, EntityManager entityManager) {
        this.projects = projects;
        this.entityManager = entityManager;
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

    @Override
    public List<Project> listAll() {
        return this.projects.findAllByOrderByOrganizationIdAscKeyAsc().stream().map(ProjectEntity::toDomain).toList();
    }

    @Override
    public List<Project> listAmong(Collection<UUID> projectIds) {
        return this.projects.findAllById(projectIds).stream().map(ProjectEntity::toDomain).toList();
    }

    @Override
    public Optional<Project> lockForWork(UUID organizationId, UUID projectId) {
        return this.projects.findSharedByOrganizationIdAndId(organizationId, projectId).map(ProjectEntity::toDomain);
    }

    @Override
    public Optional<Project> lockForChange(UUID organizationId, UUID projectId) {
        return this.projects.findExclusiveByOrganizationIdAndId(organizationId, projectId).map(ProjectEntity::toDomain);
    }

    @Override
    public Project insert(Project project) {
        try {
            this.entityManager.persist(new ProjectEntity(project));
            this.entityManager.flush();
            return project;
        } catch (ConstraintViolationException exception) {
            if (UNIQUE_VIOLATION.equals(exception.getSQLState())) {
                throw new OrganizationException(
                    DomainFailureType.CONFLICT,
                    "Project key already exists in this Organization: " + project.key().value(),
                    exception
                );
            }
            throw exception;
        }
    }

    @Override
    public void update(Project project) {
        this.projects.findById(project.id()).orElseThrow().update(project);
        this.entityManager.flush();
    }
}
