package io.taskmigo.identity.affiliation.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.AffiliationException;
import io.taskmigo.identity.affiliation.AffiliationInfo;
import io.taskmigo.identity.affiliation.AffiliationKind;
import io.taskmigo.identity.affiliation.AffiliationType;
import io.taskmigo.identity.affiliation.OrganizationPerson;
import io.taskmigo.identity.affiliation.ProjectMember;
import io.taskmigo.identity.affiliation.RepresentationInfo;
import io.taskmigo.identity.affiliation.application.api.ProjectMembershipService;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.identity.affiliation.domain.AffiliationPeriod;
import io.taskmigo.identity.affiliation.domain.Representation;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.internal.OrganizationPeopleDirectory;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.organization.model.ProjectOrganizations;
import io.taskmigo.query.ListQuerySpec;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates the members of one Project.
///
/// A change locks the row of its User first, so records of one person are checked and written one after another.
@Transactional
public class DefaultProjectMembershipService implements ProjectMembershipService {

    private final OrganizationPeopleDirectory people;
    private final AffiliationRepository affiliations;
    private final AccessScopes scopes;
    private final WorkOwnershipService ownership;
    private final AffiliationRecords records;
    private final RepresentationRepository representations;
    private final RepresentationRecords representationRecords;
    private final ProjectService projects;

    public DefaultProjectMembershipService(
        OrganizationPeopleDirectory people,
        AffiliationRepository affiliations,
        RepresentationRepository representations,
        AccessScopes scopes,
        WorkOwnershipService ownership,
        ProjectService projects,
        OrganizationService organizations,
        AuditRecorder audits,
        Clock clock
    ) {
        this.people = people;
        this.affiliations = affiliations;
        this.scopes = scopes;
        this.ownership = ownership;
        this.records = new AffiliationRecords(affiliations, audits, clock);
        this.representations = representations;
        this.representationRecords = new RepresentationRecords(representations, organizations, audits, clock);
        this.projects = projects;
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<ProjectMember> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        OwnershipContext owner = this.owner(accessScope);
        OffsetPage<UserInfo> users = this.people.list(owner, Set.of(), null, page, perPage, query, authorization);
        List<UUID> userIds = users.items().stream().map(UserInfo::id).toList();
        Map<UUID, List<Affiliation>> found = this.affiliations
            .of(owner, userIds)
            .stream()
            .collect(Collectors.groupingBy(Affiliation::userId));
        Map<UUID, List<Representation>> represented = this.representations
            .of(accessScope.id(), userIds)
            .stream()
            .collect(Collectors.groupingBy(Representation::userId));
        return new OffsetPage<>(
            users
                .items()
                .stream()
                .map(user ->
                    this.member(
                        user,
                        found.getOrDefault(user.id(), List.of()),
                        represented.getOrDefault(user.id(), List.of())
                    )
                )
                .toList(),
            users.totalItems(),
            users.totalPages()
        );
    }

    // Not read-only: the User repository locks the row, which PostgreSQL rejects in a read-only transaction.
    @Override
    public ProjectMember read(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable ObjectAuthorizationPredicate<UserInfo> listing,
        @Nullable ObjectAuthorizationPredicate<UserInfo> finding
    ) {
        OwnershipContext owner = this.owner(accessScope);
        UserInfo user = this.people
            .findForRead(userId, null, authorization)
            .orElseThrow(DefaultProjectMembershipService::unknownUser);
        List<Affiliation> found = this.affiliations.of(owner, userId);
        boolean known =
            !found.isEmpty() ||
            (listing != null && this.people.listable(userId, listing)) ||
            (finding != null && this.people.findable(userId, finding));
        if (!known) {
            throw unknownUser();
        }
        return this.member(user, found, this.representations.of(accessScope.id(), userId));
    }

    // Not read-only for the same reason as reading a person.
    @Override
    public UserInfo lookup(
        AccessScope accessScope,
        String username,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        this.owner(accessScope);
        return this.people
            .findByUsername(username.strip(), authorization)
            .orElseThrow(DefaultProjectMembershipService::unknownUser);
    }

    @Override
    public AffiliationInfo add(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        LocalDate startDate,
        @Nullable LocalDate endDate
    ) {
        OwnershipContext owner = this.lockForChange(accessScope, userId, authorization);
        return this.records.add(owner, userId, AffiliationType.MEMBERSHIP, startDate, endDate);
    }

    @Override
    public AffiliationInfo change(
        AccessScope accessScope,
        UUID userId,
        UUID membershipId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        long version
    ) {
        OwnershipContext owner = this.lockForChange(accessScope, userId, authorization);
        AffiliationInfo changed = this.records.change(
            owner,
            userId,
            membershipId,
            AffiliationKind.MEMBERSHIP,
            startDate,
            endDate,
            version
        );
        // A refusal here takes the change of the membership back with it.
        this.representationRecords.cut(
            accessScope.id(),
            userId,
            membershipId,
            new AffiliationPeriod(changed.startDate(), changed.endDate())
        );
        return changed;
    }

    @Override
    public void remove(
        AccessScope accessScope,
        UUID userId,
        UUID membershipId,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        OwnershipContext owner = this.lockForChange(accessScope, userId, authorization);
        // Before the membership that they belong to; a refusal to remove that one takes this back.
        this.representationRecords.removeWith(accessScope.id(), userId, membershipId);
        this.records.remove(owner, userId, membershipId, AffiliationKind.MEMBERSHIP);
    }

    @Override
    public RepresentationInfo addRepresentation(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        UUID organizationId,
        LocalDate startDate,
        @Nullable LocalDate endDate
    ) {
        OwnershipContext owner = this.lockForChange(accessScope, userId, authorization);
        AffiliationPeriod period = new AffiliationPeriod(startDate, endDate);
        this.requireJoinable(accessScope.id(), organizationId);
        return this.representationRecords.add(
            accessScope.id(),
            userId,
            this.affiliations.of(owner, userId),
            organizationId,
            period
        );
    }

    @Override
    public RepresentationInfo changeRepresentation(
        AccessScope accessScope,
        UUID userId,
        UUID representationId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        long version
    ) {
        OwnershipContext owner = this.lockForChange(accessScope, userId, authorization);
        return this.representationRecords.change(
            accessScope.id(),
            userId,
            representationId,
            this.affiliations.of(owner, userId),
            new AffiliationPeriod(startDate, endDate),
            version,
            organizationId -> this.requireJoinable(accessScope.id(), organizationId)
        );
    }

    @Override
    public void removeRepresentation(
        AccessScope accessScope,
        UUID userId,
        UUID representationId,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        this.lockForChange(accessScope, userId, authorization);
        this.representationRecords.remove(accessScope.id(), userId, representationId);
    }

    /// Refuses an Organization that takes no part in the Project or is archived, and keeps it from being archived until
    /// the transaction ends. The lock of the Project keeps its participation as it is.
    private void requireJoinable(UUID projectId, UUID organizationId) {
        ProjectOrganizations taking = this.projects.organizations(List.of(projectId)).get(projectId);
        // One answer whether or not the Organization exists.
        if (taking == null || taking.role(organizationId).isEmpty()) {
            throw new AffiliationException(
                AffiliationException.Type.CONFLICT,
                "The Organization takes no part in the Project"
            );
        }
        this.ownership.requireWritable(OwnershipContext.organization(organizationId));
    }

    private OwnershipContext lockForChange(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        OwnershipContext owner = this.owner(accessScope);
        this.ownership.requireProjectChangeable(owner.organizationId(), accessScope.id());
        this.people.findForChange(userId, authorization).orElseThrow(DefaultProjectMembershipService::unknownUser);
        return owner;
    }

    private OwnershipContext owner(AccessScope accessScope) {
        if (accessScope.type() != AccessScope.Type.PROJECT) {
            throw new IllegalArgumentException("Only a Project has members");
        }
        UUID organizationId = this.scopes.organizationIds(List.of(accessScope.id())).get(accessScope.id());
        if (organizationId == null) {
            throw new AffiliationException(AffiliationException.Type.NOT_FOUND, "Project not found");
        }
        return OwnershipContext.project(organizationId, accessScope.id());
    }

    private ProjectMember member(UserInfo user, List<Affiliation> found, List<Representation> represented) {
        return new ProjectMember(
            new OrganizationPerson(user, this.records.infos(found), null),
            this.representationRecords.infos(represented)
        );
    }

    private static AffiliationException unknownUser() {
        return new AffiliationException(AffiliationException.Type.NOT_FOUND, "User not found");
    }
}
