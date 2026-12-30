package io.taskmigo.identity.affiliation.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.AffiliationException;
import io.taskmigo.identity.affiliation.AffiliationInfo;
import io.taskmigo.identity.affiliation.AffiliationKind;
import io.taskmigo.identity.affiliation.AffiliationState;
import io.taskmigo.identity.affiliation.AffiliationType;
import io.taskmigo.identity.affiliation.OrganizationPerson;
import io.taskmigo.identity.affiliation.application.api.OrganizationPeopleService;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.identity.affiliation.domain.AffiliationPeriod;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.user.ScopedGrants;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.internal.OrganizationPeopleDirectory;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.ListQuerySpec;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates the people of one Organization.
///
/// A change locks the row of its User first, so records of one person are checked and written one after another.
@Transactional
public class DefaultOrganizationPeopleService implements OrganizationPeopleService {

    private static final Comparator<Affiliation> NEWEST_FIRST = Comparator.<Affiliation, LocalDate>comparing(
        affiliation -> affiliation.period().start()
    )
        .reversed()
        .thenComparing(Affiliation::type)
        .thenComparing(Affiliation::id);

    private final OrganizationPeopleDirectory people;
    private final AffiliationRepository affiliations;
    private final SubjectGrantQueryService grantQueries;
    private final MembershipService groupMemberships;
    private final WorkOwnershipService ownership;
    private final AuditRecorder audits;
    private final Clock clock;

    public DefaultOrganizationPeopleService(
        OrganizationPeopleDirectory people,
        AffiliationRepository affiliations,
        SubjectGrantQueryService grantQueries,
        MembershipService groupMemberships,
        WorkOwnershipService ownership,
        AuditRecorder audits,
        Clock clock
    ) {
        this.people = people;
        this.affiliations = affiliations;
        this.grantQueries = grantQueries;
        this.groupMemberships = groupMemberships;
        this.ownership = ownership;
        this.audits = audits;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<OrganizationPerson> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable ObjectAuthorizationPredicate<UserInfo> access
    ) {
        UUID organizationId = organizationId(accessScope);
        Map<UUID, ScopedGrants> grants = access == null ? Map.of() : this.grants(accessScope);
        OffsetPage<UserInfo> users = this.people.list(
            organizationId,
            grants.keySet(),
            access,
            page,
            perPage,
            query,
            authorization
        );
        List<UUID> shown = users.items().stream().map(UserInfo::id).toList();
        Set<UUID> visible =
            access == null
                ? Set.of()
                : this.people.visible(shown.stream().filter(grants::containsKey).toList(), access);
        Map<UUID, List<Affiliation>> records = this.affiliations
            .of(organizationId, shown)
            .stream()
            .collect(Collectors.groupingBy(Affiliation::userId));
        return new OffsetPage<>(
            users
                .items()
                .stream()
                .map(user ->
                    this.person(
                        user,
                        records.getOrDefault(user.id(), List.of()),
                        access == null ? null : visible.contains(user.id()) ? grants.get(user.id()) : none(user.id())
                    )
                )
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
        @Nullable ObjectAuthorizationPredicate<UserInfo> access,
        @Nullable ObjectAuthorizationPredicate<UserInfo> listing,
        @Nullable ObjectAuthorizationPredicate<UserInfo> finding
    ) {
        UUID organizationId = organizationId(accessScope);
        UserInfo user = this.people
            .findForRead(userId, authorization)
            .orElseThrow(DefaultOrganizationPeopleService::unknownUser);
        List<Affiliation> records = this.affiliations.of(organizationId, userId);
        boolean known =
            !records.isEmpty() ||
            (listing != null && this.people.listable(userId, listing)) ||
            (finding != null && this.people.findable(userId, finding)) ||
            this.holdsAccess(accessScope, userId, access);
        if (!known) {
            throw unknownUser();
        }
        return this.person(user, records, null);
    }

    private boolean holdsAccess(
        AccessScope accessScope,
        UUID userId,
        @Nullable ObjectAuthorizationPredicate<UserInfo> access
    ) {
        if (access == null || !this.people.visible(Set.of(userId), access).contains(userId)) {
            return false;
        }
        return (
            !this.grantQueries.roleIds(accessScope, IdentitySubjects.user(userId)).isEmpty() ||
            !this.groupMemberships.groupsForUser(accessScope, userId).isEmpty()
        );
    }

    // Not read-only for the same reason as reading a person.
    @Override
    public UserInfo lookup(
        AccessScope accessScope,
        String username,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        organizationId(accessScope);
        return this.people
            .findByUsername(username.strip(), authorization)
            .orElseThrow(DefaultOrganizationPeopleService::unknownUser);
    }

    @Override
    public AffiliationInfo add(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        AffiliationType type,
        LocalDate startDate,
        @Nullable LocalDate endDate
    ) {
        UUID organizationId = this.lockForChange(accessScope, userId, authorization);
        AffiliationPeriod period = new AffiliationPeriod(startDate, endDate);
        Affiliation added = new Affiliation(UUID.randomUUID(), organizationId, userId, type, period, 0);
        this.requireNoOverlap(added);
        Affiliation stored = this.affiliations.add(added);
        AffiliationAudit.record(this.audits, stored, null, period);
        return this.info(stored);
    }

    @Override
    public AffiliationInfo change(
        AccessScope accessScope,
        UUID userId,
        UUID affiliationId,
        AffiliationKind kind,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        long version
    ) {
        UUID organizationId = this.lockForChange(accessScope, userId, authorization);
        Affiliation current = this.find(organizationId, userId, affiliationId, kind);
        if (current.version() != version) {
            throw conflict("The record was changed meanwhile. Load it again");
        }
        AffiliationPeriod period = new AffiliationPeriod(startDate, endDate);
        if (period.equals(current.period())) {
            return this.info(current);
        }
        current.period().requireChangeableTo(period, this.today());
        Affiliation changed = current.during(period);
        this.requireNoOverlap(changed);
        Affiliation stored = this.affiliations.update(changed);
        AffiliationAudit.record(this.audits, stored, current.period(), period);
        return this.info(stored);
    }

    @Override
    public void remove(
        AccessScope accessScope,
        UUID userId,
        UUID affiliationId,
        AffiliationKind kind,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        UUID organizationId = this.lockForChange(accessScope, userId, authorization);
        Affiliation current = this.find(organizationId, userId, affiliationId, kind);
        if (current.period().state(this.today()) != AffiliationState.UPCOMING) {
            throw conflict("A record that has started cannot be removed. End it instead");
        }
        this.affiliations.delete(current.id());
        AffiliationAudit.record(this.audits, current, current.period(), null);
    }

    private UUID lockForChange(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        UUID organizationId = organizationId(accessScope);
        this.ownership.requireWritable(OwnershipContext.organization(organizationId));
        this.people.findForChange(userId, authorization).orElseThrow(DefaultOrganizationPeopleService::unknownUser);
        return organizationId;
    }

    private Affiliation find(UUID organizationId, UUID userId, UUID affiliationId, AffiliationKind kind) {
        return this.affiliations
            .find(organizationId, userId, affiliationId)
            .filter(affiliation -> kind.includes(affiliation.type()))
            .orElseThrow(() -> new AffiliationException(AffiliationException.Type.NOT_FOUND, "Record not found"));
    }

    private void requireNoOverlap(Affiliation affiliation) {
        boolean overlaps = this.affiliations
            .of(affiliation.organizationId(), affiliation.userId())
            .stream()
            .filter(other -> !other.id().equals(affiliation.id()) && other.type() == affiliation.type())
            .anyMatch(other -> other.period().overlaps(affiliation.period()));
        if (overlaps) {
            throw conflict("Another record of this type already covers some of these days");
        }
    }

    /// Returns the Roles and Groups everybody holds there, whether or not the caller may see them.
    private Map<UUID, ScopedGrants> grants(AccessScope accessScope) {
        Map<UUID, Set<UUID>> roles = this.grantQueries.roleIdsBySubject(accessScope, IdentitySubjects.USER);
        Map<UUID, Set<UUID>> groups = this.groupMemberships.groupsByUser(accessScope);
        Set<UUID> holders = new HashSet<>(roles.keySet());
        holders.addAll(groups.keySet());
        return holders
            .stream()
            .collect(
                Collectors.toMap(Function.identity(), id ->
                    new ScopedGrants(id, roles.getOrDefault(id, Set.of()), groups.getOrDefault(id, Set.of()))
                )
            );
    }

    private OrganizationPerson person(UserInfo user, List<Affiliation> records, @Nullable ScopedGrants grants) {
        return new OrganizationPerson(user, records.stream().sorted(NEWEST_FIRST).map(this::info).toList(), grants);
    }

    private AffiliationInfo info(Affiliation affiliation) {
        AffiliationPeriod period = affiliation.period();
        return new AffiliationInfo(
            affiliation.id(),
            affiliation.type(),
            period.start(),
            period.end(),
            period.state(this.today()),
            affiliation.version()
        );
    }

    private LocalDate today() {
        return LocalDate.now(this.clock);
    }

    private static ScopedGrants none(UUID userId) {
        return new ScopedGrants(userId, Set.of(), Set.of());
    }

    /// Memberships and engagements belong to Organizations.
    private static UUID organizationId(AccessScope accessScope) {
        if (accessScope.type() != AccessScope.Type.ORGANIZATION) {
            throw new IllegalArgumentException("Only an Organization has people");
        }
        return accessScope.id();
    }

    private static AffiliationException unknownUser() {
        return new AffiliationException(AffiliationException.Type.NOT_FOUND, "User not found");
    }

    private static AffiliationException conflict(String message) {
        return new AffiliationException(AffiliationException.Type.CONFLICT, message);
    }
}
