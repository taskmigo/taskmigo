package io.taskmigo.web.api.v0.project;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.AffiliationInfo;
import io.taskmigo.identity.affiliation.AffiliationState;
import io.taskmigo.identity.affiliation.OrganizationPerson;
import io.taskmigo.identity.affiliation.ProjectMember;
import io.taskmigo.identity.affiliation.RepresentationInfo;
import io.taskmigo.identity.affiliation.application.api.ProjectMembershipService;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.support.query.ListQueryOptions;
import io.taskmigo.web.api.support.query.ListQueryResolver;
import io.taskmigo.web.api.v0.support.audit.RequestAuditContexts;
import io.taskmigo.web.api.v0.support.pagination.OffsetPageRequest;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiConflict;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.request.RequestRecording;
import io.taskmigo.web.security.accessscope.SelectedAccessScope;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Reads and records the members of a Project. A membership gives no access.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Project member")
class ProjectMemberController {

    private static final String USERS_PATH = "/api/v0/users";
    private static final String LOOKUP_PATH = "/api/v0/project-members-lookup";

    private final ProjectMembershipService members;
    private final ListQueryResolver queryResolver;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final RequestAuthorization authorization;
    private final ApiResponseFactory responses;
    private final ProjectViews views;

    ProjectMemberController(
        ProjectMembershipService members,
        ListQueryResolver queryResolver,
        ObjectAuthorizationResolver objectAuthorization,
        RequestAuthorization authorization,
        ApiResponseFactory responses,
        ProjectViews views
    ) {
        this.members = members;
        this.queryResolver = queryResolver;
        this.objectAuthorization = objectAuthorization;
        this.authorization = authorization;
        this.responses = responses;
        this.views = views;
    }

    @GetMapping("/project-members")
    @QueryOperation("identity.users.people.list")
    @Operation(summary = "List the members of a Project", operationId = "listProjectMembers")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<MemberSummaryResponse>, ApiResponse.OffsetMeta>> list(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @ParameterObject @Valid ListQueryOptions query,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireProject(accessScope);
        ListQuerySpec<UserInfo> filter = this.queryResolver.resolve(query);
        ResolvedObjectAuthorization<UserInfo> visible = this.objectAuthorization.resolve();
        OffsetPage<ProjectMember> page = this.members.list(
            accessScope,
            pagination.getPage(),
            pagination.getPageSize(),
            filter,
            visible.predicate()
        );
        Map<UUID, OrganizationInfo> represented = this.views.organizationsById(
            page
                .items()
                .stream()
                .flatMap(member -> member.represented().stream())
                .distinct()
                .toList()
        );
        return this.responses.ok(
            page
                .items()
                .stream()
                .map(member ->
                    new MemberSummaryResponse(
                        member.person().user().id(),
                        member.person().user().username(),
                        member.person().user().displayName(),
                        member.person().membership(),
                        member
                            .represented()
                            .stream()
                            .map(id -> Objects.requireNonNull(represented.get(id)))
                            .sorted(Comparator.comparing(OrganizationInfo::key))
                            .map(organization ->
                                new RepresentedResponse(organization.id(), organization.key(), organization.name())
                            )
                            .toList()
                    )
                )
                .toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.project-member.listed",
            "Members listed"
        );
    }

    @GetMapping("/project-members/{userId}")
    @QueryOperation("identity.users.people.read")
    @Operation(summary = "Get a person's memberships in a Project", operationId = "readProjectMember")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<MemberResponse, ApiResponse.BasicMeta>> read(
        @PathVariable UUID userId,
        JwtAuthenticationToken authentication,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireProject(accessScope);
        ResolvedObjectAuthorization<UserInfo> listing = this.visibility(
            authentication,
            AccessScope.INSTANCE,
            USERS_PATH,
            "identity.users.list"
        );
        ResolvedObjectAuthorization<UserInfo> finding = this.visibility(
            authentication,
            accessScope,
            LOOKUP_PATH,
            "identity.users.people.lookup"
        );
        ResolvedObjectAuthorization<UserInfo> visible = this.objectAuthorization.resolve();
        ProjectMember member = this.members.read(
            accessScope,
            userId,
            visible.predicate(),
            listing == null ? null : listing.predicate(),
            finding == null ? null : finding.predicate()
        );
        OrganizationPerson person = member.person();
        return this.responses.ok(
            new MemberResponse(
                person.user().id(),
                person.user().username(),
                person.user().displayName(),
                person.affiliations().stream().map(ProjectMemberController::record).toList(),
                member.representations().stream().map(ProjectMemberController::representation).toList(),
                this.organizations(accessScope.id(), member)
            ),
            "resource.project-member.read",
            "Member read"
        );
    }

    @GetMapping("/project-members-lookup")
    @QueryOperation("identity.users.people.lookup")
    @Operation(
        summary = "Find a person by their exact username to add them to a Project",
        operationId = "lookupProjectMember"
    )
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<FoundMemberResponse, ApiResponse.BasicMeta>> lookup(
        @RequestParam String username,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireProject(accessScope);
        ResolvedObjectAuthorization<UserInfo> visible = this.objectAuthorization.resolve();
        UserInfo user = this.members.lookup(accessScope, username, visible.predicate());
        return this.responses.ok(
            new FoundMemberResponse(user.id(), user.username(), user.displayName()),
            "resource.project-member.found",
            "Person found"
        );
    }

    @PostMapping(value = "/project-members/{userId}/memberships", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Add a Project membership", operationId = "addProjectMembership")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<MembershipResponse, ApiResponse.BasicMeta>> add(
        @PathVariable UUID userId,
        @Valid @RequestBody AddRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireProject(accessScope);
        ResolvedObjectAuthorization<UserInfo> target = this.objectAuthorization.resolve();
        AffiliationInfo added = AuditContexts.call(RequestAuditContexts.of(authentication, request), () ->
            this.members.add(
                accessScope,
                userId,
                target.predicate(),
                Objects.requireNonNull(input.startDate()),
                input.endDate()
            )
        );
        return this.responses.ok(record(added), "resource.project-member.changed", "Member changed");
    }

    @PatchMapping(
        value = "/project-members/{userId}/memberships/{recordId}",
        consumes = MediaType.APPLICATION_JSON_VALUE
    )
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Change the days of a Project membership", operationId = "updateProjectMembership")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<MembershipResponse, ApiResponse.BasicMeta>> change(
        @PathVariable UUID userId,
        @PathVariable UUID recordId,
        @Valid @RequestBody ChangeRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireProject(accessScope);
        // The path also names the record, so the ACL log is told which identifier is the person.
        RequestRecording.target(request, userId);
        ResolvedObjectAuthorization<UserInfo> target = this.objectAuthorization.resolve();
        AffiliationInfo changed = AuditContexts.call(RequestAuditContexts.of(authentication, request), () ->
            this.members.change(
                accessScope,
                userId,
                recordId,
                target.predicate(),
                Objects.requireNonNull(input.startDate()),
                input.endDate(),
                Objects.requireNonNull(input.version())
            )
        );
        return this.responses.ok(record(changed), "resource.project-member.changed", "Member changed");
    }

    @DeleteMapping("/project-members/{userId}/memberships/{recordId}")
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Remove a Project membership that has not started", operationId = "removeProjectMembership")
    @OpenApiNotFound
    @OpenApiConflict
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> remove(
        @PathVariable UUID userId,
        @PathVariable UUID recordId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireProject(accessScope);
        RequestRecording.target(request, userId);
        ResolvedObjectAuthorization<UserInfo> target = this.objectAuthorization.resolve();
        AuditContexts.run(RequestAuditContexts.of(authentication, request), () ->
            this.members.remove(accessScope, userId, recordId, target.predicate())
        );
        return this.responses.ok("resource.project-member.changed", "Member changed");
    }

    @PostMapping(value = "/project-members/{userId}/representations", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("identity.users.people.change")
    @Operation(
        summary = "Record that a member represents an Organization of the Project",
        operationId = "addProjectRepresentation"
    )
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<RepresentationResponse, ApiResponse.BasicMeta>> addRepresentation(
        @PathVariable UUID userId,
        @Valid @RequestBody AddRepresentationRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireProject(accessScope);
        ResolvedObjectAuthorization<UserInfo> target = this.objectAuthorization.resolve();
        RepresentationInfo added = AuditContexts.call(RequestAuditContexts.of(authentication, request), () ->
            this.members.addRepresentation(
                accessScope,
                userId,
                target.predicate(),
                Objects.requireNonNull(input.organizationId()),
                Objects.requireNonNull(input.startDate()),
                input.endDate()
            )
        );
        return this.responses.ok(representation(added), "resource.project-member.changed", "Member changed");
    }

    @PatchMapping(
        value = "/project-members/{userId}/representations/{recordId}",
        consumes = MediaType.APPLICATION_JSON_VALUE
    )
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Change the days of a representation", operationId = "updateProjectRepresentation")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<RepresentationResponse, ApiResponse.BasicMeta>> changeRepresentation(
        @PathVariable UUID userId,
        @PathVariable UUID recordId,
        @Valid @RequestBody ChangeRepresentationRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireProject(accessScope);
        RequestRecording.target(request, userId);
        ResolvedObjectAuthorization<UserInfo> target = this.objectAuthorization.resolve();
        RepresentationInfo changed = AuditContexts.call(RequestAuditContexts.of(authentication, request), () ->
            this.members.changeRepresentation(
                accessScope,
                userId,
                recordId,
                target.predicate(),
                Objects.requireNonNull(input.startDate()),
                input.endDate(),
                Objects.requireNonNull(input.version())
            )
        );
        return this.responses.ok(representation(changed), "resource.project-member.changed", "Member changed");
    }

    @DeleteMapping("/project-members/{userId}/representations/{recordId}")
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Remove a representation that has not started", operationId = "removeProjectRepresentation")
    @OpenApiNotFound
    @OpenApiConflict
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> removeRepresentation(
        @PathVariable UUID userId,
        @PathVariable UUID recordId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireProject(accessScope);
        RequestRecording.target(request, userId);
        ResolvedObjectAuthorization<UserInfo> target = this.objectAuthorization.resolve();
        AuditContexts.run(RequestAuditContexts.of(authentication, request), () ->
            this.members.removeRepresentation(accessScope, userId, recordId, target.predicate())
        );
        return this.responses.ok("resource.project-member.changed", "Member changed");
    }

    /// Returns the Organizations that take part in the Project or are named in a representation of the member.
    private List<MemberOrganizationResponse> organizations(UUID projectId, ProjectMember member) {
        Map<UUID, ProjectViews.Participant> taking = this.views
            .participants(List.of(projectId))
            .getOrDefault(projectId, List.of())
            .stream()
            .collect(Collectors.toMap(ProjectViews.Participant::id, Function.identity()));
        List<UUID> left = member
            .representations()
            .stream()
            .map(RepresentationInfo::organizationId)
            .filter(id -> !taking.containsKey(id))
            .distinct()
            .toList();
        return Stream.concat(
            taking
                .values()
                .stream()
                .map(participant ->
                    new MemberOrganizationResponse(
                        participant.id(),
                        participant.key(),
                        participant.name(),
                        true,
                        participant.archived()
                    )
                ),
            this.views
                .organizationsById(left)
                .values()
                .stream()
                .map(organization ->
                    new MemberOrganizationResponse(
                        organization.id(),
                        organization.key(),
                        organization.name(),
                        false,
                        !organization.active()
                    )
                )
        )
            .sorted(Comparator.comparing(MemberOrganizationResponse::key))
            .toList();
    }

    private static RepresentationResponse representation(RepresentationInfo info) {
        return new RepresentationResponse(
            info.id(),
            info.membershipId(),
            info.organizationId(),
            info.startDate(),
            info.endDate(),
            info.state(),
            info.version()
        );
    }

    /// Returns which Users the caller may see through another operation, or null when they may not call it.
    private @Nullable ResolvedObjectAuthorization<UserInfo> visibility(
        JwtAuthenticationToken authentication,
        AccessScope accessScope,
        String path,
        String operation
    ) {
        String userId = authentication.getToken().getClaimAsString("user_id");
        if (userId == null) {
            return null;
        }
        var decision = this.authorization.authorize(
            new AuthorizationPrincipal(
                UUID.fromString(userId),
                Objects.requireNonNull(authentication.getToken().getClaimAsString("principal_username"))
            ),
            new AuthorizationRequest("GET", path, Map.of()).in(accessScope)
        );
        return decision.granted() ? this.objectAuthorization.resolve(decision.context(), operation) : null;
    }

    private static void requireProject(AccessScope accessScope) {
        if (accessScope.type() != AccessScope.Type.PROJECT) {
            throw new AccessDeniedException("Access denied");
        }
    }

    private static MembershipResponse record(AffiliationInfo info) {
        return new MembershipResponse(info.id(), info.startDate(), info.endDate(), info.state(), info.version());
    }

    @Schema(
        name = "ProjectMemberSummary",
        description = "A member of a Project. Membership is CURRENT, UPCOMING or ENDED."
    )
    record MemberSummaryResponse(
        UUID userId,
        String username,
        String displayName,
        @Nullable AffiliationState membership,
        @Schema(description = "The Organizations that the member represents today.")
        List<RepresentedResponse> represents
    ) {}

    @Schema(name = "RepresentedOrganization")
    record RepresentedResponse(UUID id, String key, String name) {}

    @Schema(name = "ProjectMember", description = "A person with their memberships of the Project.")
    record MemberResponse(
        UUID userId,
        String username,
        String displayName,
        List<MembershipResponse> memberships,
        List<RepresentationResponse> representations,
        @Schema(description = "The Organizations of the Project, and those that a representation names.")
        List<MemberOrganizationResponse> organizations
    ) {}

    @Schema(name = "ProjectMemberOrganization")
    record MemberOrganizationResponse(UUID id, String key, String name, boolean participating, boolean archived) {}

    @Schema(name = "ProjectRepresentation", description = "The end date is the last day of the representation.")
    record RepresentationResponse(
        UUID id,
        @Schema(description = "The membership that it belongs to. Its days stay within that membership.")
        UUID membershipId,
        UUID organizationId,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        AffiliationState state,
        long version
    ) {}

    @Schema(name = "AddProjectRepresentationRequest")
    record AddRepresentationRequest(
        @NotNull @Nullable UUID organizationId,
        @NotNull @Nullable LocalDate startDate,
        @Nullable LocalDate endDate
    ) {}

    @Schema(name = "FoundProjectMember")
    record FoundMemberResponse(UUID userId, String username, String displayName) {}

    @Schema(name = "ProjectMembership", description = "The end date is the last day of the membership.")
    record MembershipResponse(
        UUID id,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        AffiliationState state,
        long version
    ) {}

    @Schema(name = "AddProjectMembershipRequest")
    record AddRequest(@NotNull @Nullable LocalDate startDate, @Nullable LocalDate endDate) {}

    @Schema(
        name = "UpdateProjectMembershipRequest",
        description = "The days of a membership as they should be. Without an end date it has no end."
    )
    record ChangeRequest(
        @NotNull @Nullable LocalDate startDate,
        @Nullable LocalDate endDate,
        @NotNull @Nullable Long version
    ) {}

    @Schema(
        name = "UpdateProjectRepresentationRequest",
        description = "The days of a representation as they should be. Without an end date it has no end."
    )
    record ChangeRepresentationRequest(
        @NotNull @Nullable LocalDate startDate,
        @Nullable LocalDate endDate,
        @NotNull @Nullable Long version
    ) {}
}
