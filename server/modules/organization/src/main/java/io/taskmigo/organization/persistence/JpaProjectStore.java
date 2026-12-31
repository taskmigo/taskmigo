package io.taskmigo.organization.persistence;

import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.application.ProjectStore;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.domain.ProjectKey;
import io.taskmigo.organization.model.ProjectInvitation;
import io.taskmigo.organization.model.ProjectOrganizations;
import io.taskmigo.organization.model.ProjectRole;
import jakarta.persistence.EntityManager;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.hibernate.exception.ConstraintViolationException;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

/// Adapts Project storage to Spring Data JPA.
@Repository
public class JpaProjectStore implements ProjectStore {

    private static final String UNIQUE_VIOLATION = "23505";

    private final JpaProjectRepository projects;
    private final JpaProjectOrganizationRepository participations;
    private final JpaProjectInvitationRepository invitations;
    private final EntityManager entityManager;

    JpaProjectStore(
        JpaProjectRepository projects,
        JpaProjectOrganizationRepository participations,
        JpaProjectInvitationRepository invitations,
        EntityManager entityManager
    ) {
        this.projects = projects;
        this.participations = participations;
        this.invitations = invitations;
        this.entityManager = entityManager;
    }

    @Override
    public Optional<Project> find(UUID organizationId, UUID projectId) {
        return this.participations.existsById(new ProjectOrganizationId(projectId, organizationId))
            ? this.findById(projectId)
            : Optional.empty();
    }

    @Override
    public Optional<Project> findById(UUID projectId) {
        return this.projects.findById(projectId).map(ProjectEntity::toDomain);
    }

    @Override
    public Optional<Project> findByKey(UUID organizationId, ProjectKey key) {
        return this.participations
            .findByOrganizationIdAndProjectKey(organizationId, key.value())
            .flatMap(participation -> this.findById(participation.projectId));
    }

    @Override
    public List<Project> list(UUID organizationId) {
        List<UUID> ordered = this.participations
            .findAllByOrganizationIdOrderByProjectKey(organizationId)
            .stream()
            .map(participation -> participation.projectId)
            .toList();
        Map<UUID, Project> found = this.listAmong(ordered)
            .stream()
            .collect(Collectors.toMap(Project::id, Function.identity()));
        return ordered
            .stream()
            .map(id -> Objects.requireNonNull(found.get(id)))
            .toList();
    }

    @Override
    public List<Project> listOf(Collection<UUID> organizationIds) {
        return this.projects
            .findAll(ProjectSpecifications.takenBy(organizationIds))
            .stream()
            .map(ProjectEntity::toDomain)
            .toList();
    }

    @Override
    public OffsetPage<Project> search(
        Collection<UUID> organizationIds,
        @Nullable String search,
        int page,
        int perPage
    ) {
        Specification<ProjectEntity> wanted = ProjectSpecifications.takenBy(organizationIds);
        if (search != null && !search.isBlank()) {
            wanted = wanted.and(ProjectSpecifications.matching(search.strip()));
        }
        var found = this.projects.findAll(wanted, PageRequest.of(page - 1, perPage, Sort.by("name", "key", "id")));
        return new OffsetPage<>(
            found.map(ProjectEntity::toDomain).getContent(),
            found.getTotalElements(),
            found.getTotalPages()
        );
    }

    @Override
    public List<Project> listAll() {
        return this.projects.findAll().stream().map(ProjectEntity::toDomain).toList();
    }

    @Override
    public List<Project> listAmong(Collection<UUID> projectIds) {
        return this.projects.findAllById(projectIds).stream().map(ProjectEntity::toDomain).toList();
    }

    @Override
    public Optional<Project> lockForWork(UUID originOrganizationId, UUID projectId) {
        return this.projects
            .findSharedByOrganizationIdAndId(originOrganizationId, projectId)
            .map(ProjectEntity::toDomain);
    }

    @Override
    public Optional<Project> lockForChange(UUID projectId) {
        return this.projects.findExclusiveById(projectId).map(ProjectEntity::toDomain);
    }

    @Override
    public Project insert(Project project) {
        this.entityManager.persist(new ProjectEntity(project));
        this.entityManager.flush();
        this.add(project, project.organizationId(), ProjectRole.OWNER);
        return project;
    }

    @Override
    public void update(Project project) {
        this.projects.findById(project.id()).orElseThrow().update(project);
        this.entityManager.flush();
    }

    @Override
    public ProjectOrganizations organizations(UUID projectId) {
        return this.organizations(List.of(projectId)).getOrDefault(projectId, new ProjectOrganizations(Map.of()));
    }

    @Override
    public Map<UUID, ProjectOrganizations> organizations(Collection<UUID> projectIds) {
        return this.participations
            .findAllByProjectIdIn(projectIds)
            .stream()
            .collect(
                Collectors.groupingBy(
                    participation -> participation.projectId,
                    Collectors.collectingAndThen(
                        Collectors.toMap(
                            participation -> participation.organizationId,
                            participation -> participation.role
                        ),
                        ProjectOrganizations::new
                    )
                )
            );
    }

    @Override
    public void add(Project project, UUID organizationId, ProjectRole role) {
        try {
            this.entityManager.persist(
                new ProjectOrganizationEntity(project.id(), organizationId, role, project.key().value())
            );
            this.entityManager.flush();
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
    public void changeRole(UUID projectId, UUID organizationId, ProjectRole role) {
        this.participations.findById(new ProjectOrganizationId(projectId, organizationId)).orElseThrow().role = role;
        this.entityManager.flush();
    }

    @Override
    public void remove(UUID projectId, UUID organizationId) {
        this.participations.deleteById(new ProjectOrganizationId(projectId, organizationId));
        this.participations.flush();
    }

    @Override
    public Optional<ProjectInvitation> invitation(UUID invitationId) {
        return this.invitations.findOneById(invitationId).map(ProjectInvitationEntity::toModel);
    }

    @Override
    public List<ProjectInvitation> invitationsOfProject(UUID projectId) {
        return this.invitations
            .findAllByProjectIdOrderByCreatedAtAscIdAsc(projectId)
            .stream()
            .map(ProjectInvitationEntity::toModel)
            .toList();
    }

    @Override
    public List<ProjectInvitation> invitationsOfOrganization(UUID organizationId) {
        return this.invitations
            .findAllByOrganizationIdOrderByCreatedAtAscIdAsc(organizationId)
            .stream()
            .map(ProjectInvitationEntity::toModel)
            .toList();
    }

    @Override
    public void insertInvitation(ProjectInvitation invitation) {
        this.entityManager.persist(new ProjectInvitationEntity(invitation));
        this.entityManager.flush();
    }

    @Override
    public void deleteInvitation(ProjectInvitation invitation) {
        this.invitations.deleteById(invitation.id());
        this.invitations.flush();
    }
}
