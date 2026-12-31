package io.taskmigo.web.api.v0.organization;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.DirectoryPerson;
import io.taskmigo.identity.affiliation.DirectoryRelationship;
import io.taskmigo.identity.affiliation.RelationshipType;
import io.taskmigo.identity.affiliation.application.api.OrganizationDirectoryService;
import io.taskmigo.organization.model.ProjectRole;
import io.taskmigo.web.api.v0.support.pagination.OffsetPageRequest;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.security.accessscope.SelectedAccessScope;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Shows the people and Projects of an Organization, and of the Organizations below it, without changing anything.
///
/// Statements of the selected Organization decide who may open its directory. What each source shows in it is decided in
/// that Organization or Project, as for its own lists.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Organization directory")
class OrganizationDirectoryController {

    private static final String BELOW = "Include the Organizations below, on every level";
    private static final String SOURCE = "Keep what is seen through this Organization";
    private static final int SEARCH_LENGTH = 255;

    private final DirectorySources sources;
    private final OrganizationDirectoryService directory;
    private final ApiResponseFactory responses;

    OrganizationDirectoryController(
        DirectorySources sources,
        OrganizationDirectoryService directory,
        ApiResponseFactory responses
    ) {
        this.sources = sources;
        this.directory = directory;
        this.responses = responses;
    }

    @GetMapping("/organization-directory/sources")
    @Operation(
        summary = "List the Organizations that the caller sees something of in the directory",
        operationId = "listDirectorySources"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<SourceResponse>, ApiResponse.BasicMeta>> listSources(
        @Parameter(description = BELOW) @RequestParam(defaultValue = "false") boolean includeDescendants,
        JwtAuthenticationToken authentication,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        DirectorySources.Sources found = this.sources.find(
            organizationId(accessScope),
            includeDescendants,
            authentication
        );
        return this.responses.ok(
            found
                .readable()
                .stream()
                .map(found::organization)
                .sorted(Comparator.comparing(SourceResponse::name).thenComparing(SourceResponse::key))
                .toList(),
            "resource.organization-directory.sources-listed",
            "Sources listed"
        );
    }

    @GetMapping("/organization-directory/people")
    @Operation(
        summary = "List the people of an Organization and those below it, each once",
        operationId = "listDirectoryPeople"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<PersonResponse>, ApiResponse.OffsetMeta>> people(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @Parameter(description = BELOW) @RequestParam(defaultValue = "false") boolean includeDescendants,
        @Parameter(description = "Part of a name or username") @RequestParam(required = false) @Size(
            max = SEARCH_LENGTH
        ) @Nullable String search,
        @Parameter(description = SOURCE) @RequestParam(required = false) @Nullable UUID sourceOrganizationId,
        @Parameter(description = "Keep people with a relationship of this type") @RequestParam(
            required = false
        ) @Nullable RelationshipType relationship,
        JwtAuthenticationToken authentication,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID rootId = organizationId(accessScope);
        DirectorySources.Sources found = this.sources.find(rootId, includeDescendants, authentication);
        OffsetPage<DirectoryPerson> page = this.directory.people(
            rootId,
            found.people(),
            this.sources.members(found, authentication),
            new OrganizationDirectoryService.Filter(search, sourceOrganizationId, relationship),
            pagination.getPage(),
            pagination.getPageSize()
        );
        return this.responses.ok(
            page
                .items()
                .stream()
                .map(person -> person(rootId, person, found))
                .toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.organization-directory.people-listed",
            "People listed"
        );
    }

    @GetMapping("/organization-directory/projects")
    @Operation(
        summary = "List the Projects of an Organization and those below it, each once",
        operationId = "listDirectoryProjects"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<ProjectResponse>, ApiResponse.OffsetMeta>> projects(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @Parameter(description = BELOW) @RequestParam(defaultValue = "false") boolean includeDescendants,
        @Parameter(description = "Part of a name or key") @RequestParam(required = false) @Size(
            max = SEARCH_LENGTH
        ) @Nullable String search,
        @Parameter(description = SOURCE) @RequestParam(required = false) @Nullable UUID sourceOrganizationId,
        JwtAuthenticationToken authentication,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID rootId = organizationId(accessScope);
        DirectorySources.Sources found = this.sources.find(rootId, includeDescendants, authentication);
        String text = search == null ? "" : search.strip().toLowerCase(Locale.ROOT);
        List<ProjectResponse> matching = found
            .projects()
            .stream()
            .filter(project -> sourceOrganizationId == null || project.through().containsKey(sourceOrganizationId))
            .filter(
                project ->
                    project.info().name().toLowerCase(Locale.ROOT).contains(text) || project.info().key().contains(text)
            )
            .map(project -> project(rootId, project, found))
            .sorted(
                Comparator.comparing(ProjectResponse::name)
                    .thenComparing(ProjectResponse::key)
                    .thenComparing(ProjectResponse::id)
            )
            .toList();
        OffsetPage<ProjectResponse> page = slice(matching, pagination.getPage(), pagination.getPageSize());
        return this.responses.ok(
            page.items(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.organization-directory.projects-listed",
            "Projects listed"
        );
    }

    private static <T> OffsetPage<T> slice(List<T> all, int page, int perPage) {
        long from = Math.min((long) (page - 1) * perPage, all.size());
        return new OffsetPage<>(
            all.subList((int) from, (int) Math.min(from + perPage, all.size())),
            all.size(),
            (all.size() + perPage - 1) / perPage
        );
    }

    private static PersonResponse person(UUID rootId, DirectoryPerson person, DirectorySources.Sources found) {
        return new PersonResponse(
            person.user().id(),
            person.user().username(),
            person.user().displayName(),
            person.direct(),
            person
                .relationships()
                .stream()
                .map(relationship -> relationship(rootId, relationship, found))
                .toList()
        );
    }

    private static RelationshipResponse relationship(
        UUID rootId,
        DirectoryRelationship relationship,
        DirectorySources.Sources found
    ) {
        UUID projectId = relationship.projectId();
        DirectorySources.SourceProject project = projectId == null ? null : found.project(projectId);
        return new RelationshipResponse(
            relationship.type(),
            project == null
                ? null
                : new ProjectReference(
                      project.info().id(),
                      project.info().key(),
                      project.info().name(),
                      !project.info().active()
                  ),
            sorted(relationship.through(), found),
            sorted(relationship.represented(), found),
            rootId.equals(relationship.organizationId())
        );
    }

    private static List<SourceResponse> sorted(List<UUID> ids, DirectorySources.Sources found) {
        return ids
            .stream()
            .map(found::organization)
            .sorted(Comparator.comparing(SourceResponse::name).thenComparing(SourceResponse::key))
            .toList();
    }

    private static ProjectResponse project(
        UUID rootId,
        DirectorySources.SourceProject project,
        DirectorySources.Sources found
    ) {
        return new ProjectResponse(
            project.info().id(),
            project.info().key(),
            project.info().name(),
            !project.info().active(),
            project
                .through()
                .entrySet()
                .stream()
                .map(entry -> {
                    SourceResponse organization = found.organization(Objects.requireNonNull(entry.getKey()));
                    return new ParticipantResponse(organization, entry.getValue(), rootId.equals(organization.id()));
                })
                .sorted(Comparator.comparing(participant -> participant.organization().name()))
                .toList()
        );
    }

    /// Only an Organization has a directory, so selecting a Project reads like missing permission.
    private static UUID organizationId(AccessScope accessScope) {
        if (accessScope.type() != AccessScope.Type.ORGANIZATION) {
            throw new AccessDeniedException("Access denied");
        }
        return accessScope.id();
    }

    @Schema(name = "DirectorySource")
    record SourceResponse(UUID id, String key, String name, boolean archived) {}

    @Schema(name = "DirectoryProjectReference")
    record ProjectReference(UUID id, String key, String name, boolean archived) {}

    @Schema(name = "DirectoryRelationship")
    record RelationshipResponse(
        RelationshipType type,
        @Schema(description = "The Project of a membership of a Project") @Nullable ProjectReference project,
        @Schema(description = "The Organizations through which it is seen") List<SourceResponse> organizations,
        @Schema(description = "Those of them that the person represents in the Project today")
        List<SourceResponse> represents,
        @Schema(description = "Whether the Organization of the directory records it itself") boolean direct
    ) {}

    @Schema(name = "DirectoryPerson")
    record PersonResponse(
        UUID userId,
        String username,
        String displayName,
        @Schema(description = "Whether they have a membership or an engagement of the Organization itself")
        boolean direct,
        List<RelationshipResponse> relationships
    ) {}

    @Schema(name = "DirectoryParticipant")
    record ParticipantResponse(SourceResponse organization, ProjectRole role, boolean direct) {}

    @Schema(name = "DirectoryProject")
    record ProjectResponse(
        UUID id,
        String key,
        String name,
        boolean archived,
        List<ParticipantResponse> organizations
    ) {}
}
