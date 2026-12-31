package io.taskmigo.web.api.v0.project;

import io.swagger.v3.oas.annotations.media.Schema;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.organization.model.ProjectOrganizations;
import io.taskmigo.organization.model.ProjectRole;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

/// Describes Projects as one of their Organizations sees them.
@Component
class ProjectViews {

    private final ProjectService projects;
    private final OrganizationService organizations;

    ProjectViews(ProjectService projects, OrganizationService organizations) {
        this.projects = projects;
        this.organizations = organizations;
    }

    ProjectController.Response response(UUID organizationId, ProjectInfo project) {
        return this.responses(organizationId, List.of(project))
            .stream()
            .findFirst()
            .orElseThrow(OrganizationException::unknownProject);
    }

    List<ProjectController.Response> responses(UUID organizationId, List<ProjectInfo> listed) {
        Map<UUID, ProjectOrganizations> taking = this.projects.organizations(
            listed.stream().map(ProjectInfo::id).toList()
        );
        Map<UUID, OrganizationInfo> byId = this.organizationsOf(taking.values());
        return listed
            .stream()
            // The Organization can have left since the Project was read.
            .filter(project -> Objects.requireNonNull(taking.get(project.id())).role(organizationId).isPresent())
            .map(project -> {
                ProjectOrganizations participation = Objects.requireNonNull(taking.get(project.id()));
                return new ProjectController.Response(
                    project.id(),
                    organizationId,
                    project.key(),
                    project.name(),
                    project.active() ? ProjectController.Status.ACTIVE : ProjectController.Status.ARCHIVED,
                    project.createdAt(),
                    project.archivedAt(),
                    participation.role(organizationId).orElseThrow(),
                    describe(participation, byId)
                );
            })
            .toList();
    }

    /// Returns the Organizations that take part in each of these Projects, ordered by key, with one read of each.
    Map<UUID, List<Participant>> participants(Collection<UUID> projectIds) {
        Map<UUID, ProjectOrganizations> taking = this.projects.organizations(projectIds);
        Map<UUID, OrganizationInfo> byId = this.organizationsOf(taking.values());
        return taking
            .entrySet()
            .stream()
            .collect(Collectors.toMap(Map.Entry::getKey, entry -> describe(entry.getValue(), byId)));
    }

    /// Returns these Organizations by identity.
    Map<UUID, OrganizationInfo> organizationsById(Collection<UUID> ids) {
        return this.organizations
            .listAmong(ids)
            .stream()
            .collect(Collectors.toMap(OrganizationInfo::id, Function.identity()));
    }

    private Map<UUID, OrganizationInfo> organizationsOf(Collection<ProjectOrganizations> taking) {
        return this.organizationsById(
            taking
                .stream()
                .flatMap(organizationsOfProject -> organizationsOfProject.roles().keySet().stream())
                .distinct()
                .toList()
        );
    }

    /// Refuses what only an owner may read, like missing permission.
    void requireOwner(UUID organizationId, UUID projectId) {
        ProjectOrganizations taking = this.projects.organizations(List.of(projectId)).get(projectId);
        if (taking == null || !taking.owners().contains(organizationId)) {
            throw new AccessDeniedException("Access denied");
        }
    }

    private static List<Participant> describe(ProjectOrganizations taking, Map<UUID, OrganizationInfo> byId) {
        return taking
            .roles()
            .entrySet()
            .stream()
            .map(entry -> {
                OrganizationInfo organization = Objects.requireNonNull(byId.get(entry.getKey()));
                return new Participant(
                    organization.id(),
                    organization.key(),
                    organization.name(),
                    entry.getValue(),
                    !organization.active()
                );
            })
            .sorted(Comparator.comparing(Participant::key))
            .toList();
    }

    @Schema(name = "ProjectOrganization")
    record Participant(UUID id, String key, String name, ProjectRole role, boolean archived) {}
}
