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
import io.taskmigo.identity.affiliation.application.api.ProjectMembershipService;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.internal.OrganizationPeopleDirectory;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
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

    public DefaultProjectMembershipService(
        OrganizationPeopleDirectory people,
        AffiliationRepository affiliations,
        AccessScopes scopes,
        WorkOwnershipService ownership,
        AuditRecorder audits,
        Clock clock
    ) {
        this.people = people;
        this.affiliations = affiliations;
        this.scopes = scopes;
        this.ownership = ownership;
        this.records = new AffiliationRecords(affiliations, audits, clock);
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<OrganizationPerson> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        OwnershipContext owner = this.owner(accessScope);
        OffsetPage<UserInfo> users = this.people.list(owner, Set.of(), null, page, perPage, query, authorization);
        Map<UUID, List<Affiliation>> found = this.affiliations
            .of(owner, users.items().stream().map(UserInfo::id).toList())
            .stream()
            .collect(Collectors.groupingBy(Affiliation::userId));
        return new OffsetPage<>(
            users
                .items()
                .stream()
                .map(user -> this.person(user, found.getOrDefault(user.id(), List.of())))
                .toList(),
            users.totalItems(),
            users.totalPages()
        );
    }

    // Not read-only: the User repository locks the row, which PostgreSQL rejects in a read-only transaction.
    @Override
    public OrganizationPerson read(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable ObjectAuthorizationPredicate<UserInfo> listing,
        @Nullable ObjectAuthorizationPredicate<UserInfo> finding
    ) {
        OwnershipContext owner = this.owner(accessScope);
        UserInfo user = this.people
            .findForRead(userId, authorization)
            .orElseThrow(DefaultProjectMembershipService::unknownUser);
        List<Affiliation> found = this.affiliations.of(owner, userId);
        boolean known =
            !found.isEmpty() ||
            (listing != null && this.people.listable(userId, listing)) ||
            (finding != null && this.people.findable(userId, finding));
        if (!known) {
            throw unknownUser();
        }
        return this.person(user, found);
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
        return this.records.change(
            owner,
            userId,
            membershipId,
            AffiliationKind.MEMBERSHIP,
            startDate,
            endDate,
            version
        );
    }

    @Override
    public void remove(
        AccessScope accessScope,
        UUID userId,
        UUID membershipId,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        OwnershipContext owner = this.lockForChange(accessScope, userId, authorization);
        this.records.remove(owner, userId, membershipId, AffiliationKind.MEMBERSHIP);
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

    private OrganizationPerson person(UserInfo user, List<Affiliation> found) {
        return new OrganizationPerson(user, this.records.infos(found), null);
    }

    private static AffiliationException unknownUser() {
        return new AffiliationException(AffiliationException.Type.NOT_FOUND, "User not found");
    }
}
