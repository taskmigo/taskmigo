package io.taskmigo.identity.user.persistence;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.AffiliationType;
import io.taskmigo.identity.affiliation.persistence.AffiliationSpecifications;
import io.taskmigo.identity.persistence.query.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.identity.persistence.query.JpaQueryPredicateBinder;
import io.taskmigo.identity.persistence.query.ObjectAuthorizationPredicateBinder;
import io.taskmigo.identity.persistence.query.QueryPredicateBinder;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.internal.OrganizationPeopleDirectory;
import io.taskmigo.identity.user.domain.Username;
import io.taskmigo.jpaquery.JpaQuerySortSpecifications;
import io.taskmigo.jpaquery.JpaQuerySpecifications;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.ListQuerySpec;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

/// Finds the people of Organizations among the Users.
@Repository
class JpaOrganizationPeopleDirectory implements OrganizationPeopleDirectory {

    private static final Logger LOGGER = LoggerFactory.getLogger(JpaOrganizationPeopleDirectory.class);

    private final JpaUserRepository users;
    private final ListOrganizationPeopleQuerySchema listSchema;
    private final QueryPredicateBinder<UserInfo, UserEntity> listFilterBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> listAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> accessAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> listingAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> readAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> changeAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> lookupAuthorizationBinder;

    JpaOrganizationPeopleDirectory(
        JpaUserRepository users,
        ListOrganizationPeopleQuerySchema listSchema,
        ListScopedGrantsQuerySchema accessSchema,
        ReadOrganizationPersonQuerySchema readSchema,
        ChangeOrganizationPersonQuerySchema changeSchema,
        LookupOrganizationPersonQuerySchema lookupSchema,
        ListUsersQuerySchema listingSchema
    ) {
        this.users = users;
        this.listSchema = listSchema;
        this.listFilterBinder = new JpaQueryPredicateBinder<>(UserInfo.class, listSchema);
        this.listAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, listSchema);
        this.accessAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, accessSchema);
        this.listingAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, listingSchema);
        this.readAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, readSchema);
        this.changeAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, changeSchema);
        this.lookupAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, lookupSchema);
    }

    @Override
    public OffsetPage<UserInfo> list(
        OwnershipContext owner,
        Set<UUID> holders,
        @Nullable ObjectAuthorizationPredicate<UserInfo> access,
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        Specification<UserEntity> belonging = AffiliationSpecifications.recordedIn(owner, UserEntity_.id);
        if (access != null && !holders.isEmpty()) {
            belonging = belonging.or(among(holders).and(this.accessAuthorizationBinder.bind(access)));
        }
        Specification<UserEntity> present = active().and(belonging);
        if (owner.projectId() == null) {
            present = present.or(managed(owner.organizationId()));
        }
        Sort sort = JpaQuerySortSpecifications.hasSorting(query) ? Sort.unsorted() : Sort.by("id");
        Specification<UserEntity> ordering = JpaQuerySortSpecifications.bind(query, this.listSchema);
        Specification<UserEntity> authorized = JpaQuerySpecifications.authorized(
            this.listAuthorizationBinder.bind(authorization),
            this.listFilterBinder.bind(query.predicate())
        );
        var result = this.users.findAll(
            present.and(authorized).and(ordering),
            PageRequest.of(page - 1, perPage, sort)
        );
        return new OffsetPage<>(
            result.map(JpaUserQueryRepository::info).getContent(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    @Override
    public Set<UUID> listed(Collection<UUID> ids, ObjectAuthorizationPredicate<UserInfo> authorization) {
        if (ids.isEmpty()) {
            return Set.of();
        }
        return this.users
            .findAll(eligible(ids).and(this.listAuthorizationBinder.bind(authorization)))
            .stream()
            .map(UserEntity::id)
            .collect(Collectors.toSet());
    }

    @Override
    public OffsetPage<UserInfo> recorded(
        List<Recorded> sources,
        @Nullable AffiliationType type,
        LocalDate today,
        @Nullable String search,
        int page,
        int perPage
    ) {
        if (sources.isEmpty()) {
            return new OffsetPage<>(List.of(), 0, 0);
        }
        Specification<UserEntity> specification = active().and(Specification.anyOf(this.shownBy(sources, type, today)));
        if (search != null && !search.isBlank()) {
            specification = specification.and(named(search.strip()));
        }
        var result = this.users.findAll(
            specification,
            PageRequest.of(page - 1, perPage, Sort.by("firstName", "lastName", "username", "id"))
        );
        return new OffsetPage<>(
            result.map(JpaUserQueryRepository::info).getContent(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    /// Returns one condition for all sources that show everybody, so that their number does not grow the query, and one
    /// for each source with a condition of its own.
    private List<Specification<UserEntity>> shownBy(
        List<Recorded> sources,
        @Nullable AffiliationType type,
        LocalDate today
    ) {
        List<Specification<UserEntity>> shown = new ArrayList<>();
        List<UUID> organizations = new ArrayList<>();
        List<UUID> projects = new ArrayList<>();
        for (Recorded source : sources) {
            if (source.visible().isAlwaysFalse()) {
                continue;
            }
            UUID organizationId = source.organizationId();
            UUID projectId = source.projectId();
            boolean everybody = source.visible().isAlwaysTrue();
            if (organizationId != null) {
                if (everybody) {
                    organizations.add(organizationId);
                } else {
                    shown.add(
                        AffiliationSpecifications.<UserEntity>currentIn(
                            List.of(organizationId),
                            type,
                            today,
                            UserEntity_.id
                        ).and(this.listAuthorizationBinder.bind(source.visible()))
                    );
                }
            } else if (projectId != null) {
                if (everybody) {
                    projects.add(projectId);
                } else {
                    shown.add(
                        AffiliationSpecifications.<UserEntity>currentInProjects(
                            List.of(projectId),
                            today,
                            UserEntity_.id
                        ).and(this.listAuthorizationBinder.bind(source.visible()))
                    );
                }
            }
        }
        if (!organizations.isEmpty()) {
            shown.add(AffiliationSpecifications.currentIn(organizations, type, today, UserEntity_.id));
        }
        if (!projects.isEmpty()) {
            shown.add(AffiliationSpecifications.currentInProjects(projects, today, UserEntity_.id));
        }
        // Without any source that shows somebody, nobody matches.
        return shown.isEmpty() ? List.of((root, query, builder) -> builder.disjunction()) : shown;
    }

    @Override
    public Set<UUID> visible(
        Collection<UUID> ids,
        @Nullable UUID managedBy,
        ObjectAuthorizationPredicate<UserInfo> access
    ) {
        if (ids.isEmpty()) {
            return Set.of();
        }
        return this.users
            .findAll(readable(ids, managedBy).and(this.accessAuthorizationBinder.bind(access)))
            .stream()
            .map(UserEntity::id)
            .collect(Collectors.toSet());
    }

    @Override
    public boolean listable(UUID id, ObjectAuthorizationPredicate<UserInfo> listing) {
        return this.one(eligible(List.of(id)), this.listingAuthorizationBinder, listing).isPresent();
    }

    @Override
    public boolean findable(UUID id, ObjectAuthorizationPredicate<UserInfo> finding) {
        return this.one(eligible(List.of(id)), this.lookupAuthorizationBinder, finding).isPresent();
    }

    @Override
    public Optional<UserInfo> findForRead(
        UUID id,
        @Nullable UUID managedBy,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        return this.one(readable(List.of(id), managedBy), this.readAuthorizationBinder, authorization);
    }

    @Override
    public Optional<UserInfo> findForChange(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization) {
        return this.one(eligible(List.of(id)), this.changeAuthorizationBinder, authorization);
    }

    @Override
    public void lockAll(Collection<UUID> ids) {
        // Reading the rows is what locks them.
        int locked = lockOrder(ids)
            .stream()
            .mapToInt(batch -> this.users.findAllByIdInOrderById(batch).size())
            .sum();
        LOGGER.debug("Locked {} of {} Users", locked, ids.size());
    }

    /// Splits the ids so that the statements lock them in the order of `UUID.compareTo`. PostgreSQL compares ids without
    /// a sign, so those that Java reads as negative come first, in a statement of their own.
    static List<List<UUID>> lockOrder(Collection<UUID> ids) {
        return Stream.of(true, false)
            .map(negative ->
                ids
                    .stream()
                    .filter(id -> id.getMostSignificantBits() < 0 == negative)
                    .toList()
            )
            .filter(batch -> !batch.isEmpty())
            .toList();
    }

    @Override
    public Optional<UserInfo> findByUsername(String username, ObjectAuthorizationPredicate<UserInfo> authorization) {
        Specification<UserEntity> named = (root, query, builder) ->
            builder.and(
                builder.equal(root.get(UserEntity_.username), username),
                builder.equal(root.get(UserEntity_.status), UserStatus.ACTIVE),
                builder.notEqual(root.get(UserEntity_.username), Username.SYSTEM)
            );
        return this.one(named, this.lookupAuthorizationBinder, authorization);
    }

    private Optional<UserInfo> one(
        Specification<UserEntity> target,
        ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> binder,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        return this.users.findOne(target.and(binder.bind(authorization))).map(JpaUserQueryRepository::info);
    }

    private static Specification<UserEntity> named(String search) {
        return (root, query, builder) -> {
            String pattern = "%" + search.toLowerCase(Locale.ROOT).replaceAll("([\\\\%_])", "\\\\$1") + "%";
            // The display name is the first and the last name.
            var displayName = builder.concat(
                builder.concat(root.get(UserEntity_.firstName), " "),
                root.get(UserEntity_.lastName)
            );
            return builder.or(
                builder.like(builder.lower(displayName), pattern, '\\'),
                builder.like(builder.lower(root.get(UserEntity_.username)), pattern, '\\')
            );
        };
    }

    /// The accounts that an Organization manages and that still have an identity to show.
    private static Specification<UserEntity> managed(UUID organizationId) {
        return (root, query, builder) ->
            builder.and(
                builder.equal(root.get(UserEntity_.managingOrganizationId), organizationId),
                root.get(UserEntity_.status).in(UserStatus.ACTIVE, UserStatus.SUSPENDED, UserStatus.DISABLED),
                builder.notEqual(root.get(UserEntity_.username), Username.SYSTEM)
            );
    }

    /// Active people, and also the accounts that the Organization manages while they are inactive.
    private static Specification<UserEntity> readable(Collection<UUID> ids, @Nullable UUID managedBy) {
        Specification<UserEntity> active = eligible(ids);
        return managedBy == null ? active : active.or(among(ids).and(managed(managedBy)));
    }

    private static Specification<UserEntity> eligible(Collection<UUID> ids) {
        return among(ids).and(active());
    }

    private static Specification<UserEntity> among(Collection<UUID> ids) {
        return (root, query, builder) -> root.get(UserEntity_.id).in(ids);
    }

    private static Specification<UserEntity> active() {
        return (root, query, builder) ->
            builder.and(
                builder.equal(root.get(UserEntity_.status), UserStatus.ACTIVE),
                builder.notEqual(root.get(UserEntity_.username), Username.SYSTEM)
            );
    }
}
