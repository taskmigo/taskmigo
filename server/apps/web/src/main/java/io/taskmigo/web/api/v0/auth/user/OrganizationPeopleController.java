package io.taskmigo.web.api.v0.auth.user;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.RequestAuthorizationResult;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.AffiliationInfo;
import io.taskmigo.identity.affiliation.AffiliationKind;
import io.taskmigo.identity.affiliation.AffiliationState;
import io.taskmigo.identity.affiliation.AffiliationType;
import io.taskmigo.identity.affiliation.OrganizationPerson;
import io.taskmigo.identity.affiliation.application.api.OrganizationPeopleService;
import io.taskmigo.identity.user.ScopedGrants;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.support.query.ListQueryOptions;
import io.taskmigo.web.api.support.query.ListQueryResolver;
import io.taskmigo.web.api.v0.support.access.AccessAssembler;
import io.taskmigo.web.api.v0.support.access.AccessSet;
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
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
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

/// Reads and records the people of an Organization: their memberships and engagements. Their access is read and changed
/// through the grant operations.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Organization people")
class OrganizationPeopleController {

    private static final String GRANTS_PATH = "/api/v0/grants/users";
    private static final String USERS_PATH = "/api/v0/users";
    private static final String LOOKUP_PATH = "/api/v0/organization-people-lookup";

    private final OrganizationPeopleService people;
    private final AccessAssembler access;
    private final ListQueryResolver queryResolver;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final RequestAuthorization authorization;
    private final ApiResponseFactory responses;

    OrganizationPeopleController(
        OrganizationPeopleService people,
        AccessAssembler access,
        ListQueryResolver queryResolver,
        ObjectAuthorizationResolver objectAuthorization,
        RequestAuthorization authorization,
        ApiResponseFactory responses
    ) {
        this.people = people;
        this.access = access;
        this.queryResolver = queryResolver;
        this.objectAuthorization = objectAuthorization;
        this.authorization = authorization;
        this.responses = responses;
    }

    @GetMapping("/organization-people")
    @QueryOperation("identity.users.people.list")
    @Operation(summary = "List the people of an organization", operationId = "listOrganizationPeople")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<PersonSummaryResponse>, ApiResponse.OffsetMeta>> list(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @ParameterObject @Valid ListQueryOptions query,
        JwtAuthenticationToken authentication,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireOrganization(accessScope);
        ListQuerySpec<UserInfo> filter = this.queryResolver.resolve(query);
        ResolvedObjectAuthorization<UserInfo> visible = this.objectAuthorization.resolve();
        ResolvedObjectAuthorization<UserInfo> grants = this.grantsVisibility(authentication, accessScope);
        OffsetPage<OrganizationPerson> page = this.people.list(
            accessScope,
            pagination.getPage(),
            pagination.getPageSize(),
            filter,
            visible.predicate(),
            grants == null ? null : grants.predicate()
        );
        Map<UUID, AccessSet.Reference> groups = this.access.groups(ids(page, ScopedGrants::groupIds));
        Map<UUID, AccessSet.Reference> roles = this.access.roles(ids(page, ScopedGrants::roleIds));
        return this.responses.ok(
            page
                .items()
                .stream()
                .map(person -> summary(person, groups, roles))
                .toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.organization-person.listed",
            "People listed"
        );
    }

    @GetMapping("/organization-people/{userId}")
    @QueryOperation("identity.users.people.read")
    @Operation(
        summary = "Get a person's memberships and engagements in an organization",
        operationId = "readOrganizationPerson"
    )
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<PersonResponse, ApiResponse.BasicMeta>> read(
        @PathVariable UUID userId,
        JwtAuthenticationToken authentication,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireOrganization(accessScope);
        ResolvedObjectAuthorization<UserInfo> grants = this.grantsVisibility(authentication, accessScope);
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
        OrganizationPerson person = this.people.read(
            accessScope,
            userId,
            visible.predicate(),
            grants == null ? null : grants.predicate(),
            listing == null ? null : listing.predicate(),
            finding == null ? null : finding.predicate()
        );
        return this.responses.ok(
            new PersonResponse(
                person.user().id(),
                person.user().username(),
                person.user().displayName(),
                records(person, AffiliationKind.MEMBERSHIP),
                records(person, AffiliationKind.ENGAGEMENT)
            ),
            "resource.organization-person.read",
            "Person read"
        );
    }

    @GetMapping("/organization-people-lookup")
    @QueryOperation("identity.users.people.lookup")
    @Operation(
        summary = "Find a person by their exact username to add them to an organization",
        operationId = "lookupOrganizationPerson"
    )
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<FoundPersonResponse, ApiResponse.BasicMeta>> lookup(
        @RequestParam String username,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        requireOrganization(accessScope);
        ResolvedObjectAuthorization<UserInfo> visible = this.objectAuthorization.resolve();
        UserInfo user = this.people.lookup(accessScope, username, visible.predicate());
        return this.responses.ok(
            new FoundPersonResponse(user.id(), user.username(), user.displayName()),
            "resource.organization-person.found",
            "Person found"
        );
    }

    @PostMapping(value = "/organization-people/{userId}/memberships", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Add a membership", operationId = "addOrganizationMembership")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<RecordResponse, ApiResponse.BasicMeta>> addMembership(
        @PathVariable UUID userId,
        @Valid @RequestBody MembershipRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        return this.add(
            userId,
            AffiliationType.MEMBERSHIP,
            Objects.requireNonNull(request.startDate()),
            request.endDate(),
            authentication,
            httpRequest,
            accessScope
        );
    }

    @PostMapping(value = "/organization-people/{userId}/engagements", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Add an engagement", operationId = "addOrganizationEngagement")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<RecordResponse, ApiResponse.BasicMeta>> addEngagement(
        @PathVariable UUID userId,
        @Valid @RequestBody EngagementRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        AffiliationType type = Objects.requireNonNull(request.type()).affiliationType();
        return this.add(
            userId,
            type,
            Objects.requireNonNull(request.startDate()),
            request.endDate(),
            authentication,
            httpRequest,
            accessScope
        );
    }

    @PatchMapping(
        value = "/organization-people/{userId}/memberships/{recordId}",
        consumes = MediaType.APPLICATION_JSON_VALUE
    )
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Change the days of a membership", operationId = "updateOrganizationMembership")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<RecordResponse, ApiResponse.BasicMeta>> updateMembership(
        @PathVariable UUID userId,
        @PathVariable UUID recordId,
        @Valid @RequestBody PeriodRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        return this.change(
            userId,
            recordId,
            AffiliationKind.MEMBERSHIP,
            request,
            authentication,
            httpRequest,
            accessScope
        );
    }

    @PatchMapping(
        value = "/organization-people/{userId}/engagements/{recordId}",
        consumes = MediaType.APPLICATION_JSON_VALUE
    )
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Change the days of an engagement", operationId = "updateOrganizationEngagement")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<RecordResponse, ApiResponse.BasicMeta>> updateEngagement(
        @PathVariable UUID userId,
        @PathVariable UUID recordId,
        @Valid @RequestBody PeriodRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        return this.change(
            userId,
            recordId,
            AffiliationKind.ENGAGEMENT,
            request,
            authentication,
            httpRequest,
            accessScope
        );
    }

    @DeleteMapping("/organization-people/{userId}/memberships/{recordId}")
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Remove a membership that has not started", operationId = "removeOrganizationMembership")
    @OpenApiNotFound
    @OpenApiConflict
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> removeMembership(
        @PathVariable UUID userId,
        @PathVariable UUID recordId,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        return this.remove(userId, recordId, AffiliationKind.MEMBERSHIP, authentication, httpRequest, accessScope);
    }

    @DeleteMapping("/organization-people/{userId}/engagements/{recordId}")
    @QueryOperation("identity.users.people.change")
    @Operation(summary = "Remove an engagement that has not started", operationId = "removeOrganizationEngagement")
    @OpenApiNotFound
    @OpenApiConflict
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> removeEngagement(
        @PathVariable UUID userId,
        @PathVariable UUID recordId,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        return this.remove(userId, recordId, AffiliationKind.ENGAGEMENT, authentication, httpRequest, accessScope);
    }

    private ResponseEntity<ApiResponse<RecordResponse, ApiResponse.BasicMeta>> add(
        UUID userId,
        AffiliationType type,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        AccessScope accessScope
    ) {
        requireOrganization(accessScope);
        ResolvedObjectAuthorization<UserInfo> target = this.objectAuthorization.resolve();
        AffiliationInfo added = AuditContexts.call(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.people.add(accessScope, userId, target.predicate(), type, startDate, endDate)
        );
        return this.responses.ok(record(added), "resource.organization-person.changed", "Person changed");
    }

    private ResponseEntity<ApiResponse<RecordResponse, ApiResponse.BasicMeta>> change(
        UUID userId,
        UUID recordId,
        AffiliationKind kind,
        PeriodRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        AccessScope accessScope
    ) {
        requireOrganization(accessScope);
        // The path also names the record, so the ACL log is told which identifier is the person.
        RequestRecording.target(httpRequest, userId);
        ResolvedObjectAuthorization<UserInfo> target = this.objectAuthorization.resolve();
        AffiliationInfo changed = AuditContexts.call(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.people.change(
                accessScope,
                userId,
                recordId,
                kind,
                target.predicate(),
                Objects.requireNonNull(request.startDate()),
                request.endDate(),
                Objects.requireNonNull(request.version())
            )
        );
        return this.responses.ok(record(changed), "resource.organization-person.changed", "Person changed");
    }

    private ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> remove(
        UUID userId,
        UUID recordId,
        AffiliationKind kind,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        AccessScope accessScope
    ) {
        requireOrganization(accessScope);
        // The path also names the record, so the ACL log is told which identifier is the person.
        RequestRecording.target(httpRequest, userId);
        ResolvedObjectAuthorization<UserInfo> target = this.objectAuthorization.resolve();
        AuditContexts.run(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.people.remove(accessScope, userId, recordId, kind, target.predicate())
        );
        return this.responses.ok("resource.organization-person.changed", "Person changed");
    }

    /// Returns whose access the caller may see, or null when they may not list access in this Organization.
    private @Nullable ResolvedObjectAuthorization<UserInfo> grantsVisibility(
        JwtAuthenticationToken authentication,
        AccessScope accessScope
    ) {
        return this.visibility(authentication, accessScope, GRANTS_PATH, "identity.users.grants.list");
    }

    /// Returns which Users another operation shows the caller, or null when they may not call it.
    private @Nullable ResolvedObjectAuthorization<UserInfo> visibility(
        JwtAuthenticationToken authentication,
        AccessScope accessScope,
        String path,
        String operation
    ) {
        var decision = this.decide(authentication, accessScope, path);
        return decision == null ? null : this.objectAuthorization.resolve(decision.context(), operation);
    }

    private @Nullable RequestAuthorizationResult decide(
        JwtAuthenticationToken authentication,
        AccessScope accessScope,
        String path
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
        return decision.granted() ? decision : null;
    }

    /// Projects record no memberships or engagements, so selecting one reads like missing permission.
    private static void requireOrganization(AccessScope accessScope) {
        if (accessScope.type() != AccessScope.Type.ORGANIZATION) {
            throw new AccessDeniedException("Access denied");
        }
    }

    private static Set<UUID> ids(OffsetPage<OrganizationPerson> page, Function<ScopedGrants, Set<UUID>> part) {
        return page
            .items()
            .stream()
            .map(OrganizationPerson::grants)
            .filter(Objects::nonNull)
            .flatMap(grants -> part.apply(grants).stream())
            .collect(Collectors.toSet());
    }

    private static PersonSummaryResponse summary(
        OrganizationPerson person,
        Map<UUID, AccessSet.Reference> groups,
        Map<UUID, AccessSet.Reference> roles
    ) {
        ScopedGrants grants = person.grants();
        AffiliationState membership = person.membership();
        return new PersonSummaryResponse(
            person.user().id(),
            person.user().username(),
            person.user().displayName(),
            membership,
            person.currentEngagements().stream().map(EngagementType::of).toList(),
            grants == null ? null : named(grants.groupIds(), groups),
            grants == null ? null : named(grants.roleIds(), roles)
        );
    }

    private static List<AccessSet.Reference> named(Set<UUID> ids, Map<UUID, AccessSet.Reference> known) {
        return ids
            .stream()
            .map(known::get)
            .filter(Objects::nonNull)
            .sorted(Comparator.comparing(AccessSet.Reference::displayName).thenComparing(AccessSet.Reference::code))
            .toList();
    }

    private static List<RecordResponse> records(OrganizationPerson person, AffiliationKind kind) {
        return person
            .affiliations()
            .stream()
            .filter(affiliation -> kind.includes(affiliation.type()))
            .map(OrganizationPeopleController::record)
            .toList();
    }

    private static RecordResponse record(AffiliationInfo info) {
        return new RecordResponse(
            info.id(),
            info.type().engagement() ? EngagementType.of(info.type()) : null,
            info.startDate(),
            info.endDate(),
            info.state(),
            info.version()
        );
    }

    @Schema(name = "EngagementType", description = "Employee is internal; the others are external.")
    enum EngagementType {
        EMPLOYEE,
        CONTRACTOR,
        PARTNER,
        GUEST;

        AffiliationType affiliationType() {
            return AffiliationType.valueOf(this.name());
        }

        static EngagementType of(AffiliationType type) {
            return valueOf(type.name());
        }
    }

    @Schema(
        name = "OrganizationPersonSummary",
        description = "A person of an Organization. Membership is CURRENT, UPCOMING or ENDED, and absent without one. Groups and roles are absent when the caller may not list access."
    )
    record PersonSummaryResponse(
        UUID userId,
        String username,
        String displayName,
        @Nullable AffiliationState membership,
        List<EngagementType> engagements,
        @Nullable List<AccessSet.Reference> groups,
        @Nullable List<AccessSet.Reference> roles
    ) {}

    @Schema(name = "OrganizationPerson", description = "A person with their memberships and engagements.")
    record PersonResponse(
        UUID userId,
        String username,
        String displayName,
        List<RecordResponse> memberships,
        List<RecordResponse> engagements
    ) {}

    @Schema(name = "FoundOrganizationPerson")
    record FoundPersonResponse(UUID userId, String username, String displayName) {}

    @Schema(
        name = "AffiliationRecord",
        description = "A membership, or an engagement when it has a type. The end date is its last day."
    )
    record RecordResponse(
        UUID id,
        @Nullable EngagementType engagementType,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        AffiliationState state,
        long version
    ) {}

    @Schema(name = "AddMembershipRequest")
    record MembershipRequest(@NotNull @Nullable LocalDate startDate, @Nullable LocalDate endDate) {}

    @Schema(name = "AddEngagementRequest")
    record EngagementRequest(
        @NotNull @Nullable EngagementType type,
        @NotNull @Nullable LocalDate startDate,
        @Nullable LocalDate endDate
    ) {}

    @Schema(
        name = "UpdateAffiliationPeriodRequest",
        description = "The days of a record as they should be. Without an end date the record has no end."
    )
    record PeriodRequest(
        @NotNull @Nullable LocalDate startDate,
        @Nullable LocalDate endDate,
        @NotNull @Nullable Long version
    ) {}
}
