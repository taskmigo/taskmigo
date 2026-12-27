package io.taskmigo.identity.user.persistence;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.persistence.query.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.identity.persistence.query.JpaQueryPredicateBinder;
import io.taskmigo.identity.persistence.query.ObjectAuthorizationPredicateBinder;
import io.taskmigo.identity.persistence.query.QueryPredicateBinder;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.UserQueryRepository;
import io.taskmigo.identity.user.domain.User;
import io.taskmigo.identity.user.domain.UserProfile;
import io.taskmigo.jpaquery.JpaQuerySortSpecifications;
import io.taskmigo.jpaquery.JpaQuerySpecifications;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

/// Reads User projections and resolves mutation targets through operation-scoped JPA query schemas.
@Repository
public class JpaUserQueryRepository implements UserQueryRepository {

    private final JpaUserRepository users;
    private final ListUsersQuerySchema listSchema;
    private final QueryPredicateBinder<UserInfo, UserEntity> listFilterBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> listAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> deleteAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> updateAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> passwordAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> readAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> effectiveStatementsAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> grantsReadAuthorizationBinder;
    private final ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> grantsUpdateAuthorizationBinder;

    JpaUserQueryRepository(
        JpaUserRepository users,
        ListUsersQuerySchema listSchema,
        DeleteUserQuerySchema deleteSchema,
        UpdateUserQuerySchema updateSchema,
        SetUserPasswordQuerySchema passwordSchema,
        ReadUserQuerySchema readSchema,
        UserEffectiveStatementsQuerySchema effectiveStatementsSchema,
        ReadScopedGrantsQuerySchema grantsReadSchema,
        UpdateScopedGrantsQuerySchema grantsUpdateSchema
    ) {
        this.users = users;
        this.listSchema = listSchema;
        this.listFilterBinder = new JpaQueryPredicateBinder<>(UserInfo.class, listSchema);
        this.listAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, listSchema);
        this.deleteAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, deleteSchema);
        this.updateAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, updateSchema);
        this.passwordAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, passwordSchema);
        this.readAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(UserInfo.class, readSchema);
        this.effectiveStatementsAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(
            UserInfo.class,
            effectiveStatementsSchema
        );
        this.grantsReadAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(
            UserInfo.class,
            grantsReadSchema
        );
        this.grantsUpdateAuthorizationBinder = new JpaObjectAuthorizationPredicateBinder<>(
            UserInfo.class,
            grantsUpdateSchema
        );
    }

    @Override
    public Optional<UserInfo> find(UUID id) {
        return this.users
            .findById(id)
            .filter(user -> user.status() != UserStatus.TOMBSTONE)
            .map(JpaUserQueryRepository::info);
    }

    @Override
    public List<UserInfo> findAll(Collection<UUID> ids) {
        return this.users
            .findAllById(ids)
            .stream()
            .filter(user -> user.status() != UserStatus.TOMBSTONE)
            .map(JpaUserQueryRepository::info)
            .toList();
    }

    @Override
    public Optional<UserInfo> findByUsername(String username) {
        return this.users
            .findByUsername(username)
            .filter(user -> user.status() != UserStatus.TOMBSTONE)
            .map(JpaUserQueryRepository::info);
    }

    @Override
    public Optional<User> findForDelete(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization) {
        return this.authorizedFind(id, authorization, this.deleteAuthorizationBinder).map(UserEntity::toDomain);
    }

    @Override
    public Optional<User> findForUpdate(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization) {
        return this.authorizedFind(id, authorization, this.updateAuthorizationBinder).map(UserEntity::toDomain);
    }

    @Override
    public Optional<User> findForGrantsRead(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization) {
        return this.authorizedFind(id, authorization, this.grantsReadAuthorizationBinder).map(UserEntity::toDomain);
    }

    @Override
    public Optional<User> findForGrantsUpdate(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization) {
        return this.authorizedFind(id, authorization, this.grantsUpdateAuthorizationBinder).map(UserEntity::toDomain);
    }

    @Override
    public Optional<User> findForPassword(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization) {
        return this.authorizedFind(id, authorization, this.passwordAuthorizationBinder).map(UserEntity::toDomain);
    }

    @Override
    public Optional<UserInfo> findForRead(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization) {
        return this.authorizedFind(id, authorization, this.readAuthorizationBinder).map(JpaUserQueryRepository::info);
    }

    @Override
    public Optional<UserInfo> findForEffectiveStatements(
        UUID id,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        return this.authorizedFind(id, authorization, this.effectiveStatementsAuthorizationBinder).map(
            JpaUserQueryRepository::info
        );
    }

    @Override
    public Optional<AuthenticationInfo> findForAuthentication(String username) {
        return this.users.findByUsername(username).map(JpaUserQueryRepository::authentication);
    }

    @Override
    public Optional<AuthenticationInfo> findForAuthentication(UUID id) {
        return this.users
            .findById(id)
            .filter(user -> user.status() != UserStatus.TOMBSTONE)
            .map(JpaUserQueryRepository::authentication);
    }

    @Override
    public boolean exists(UUID id) {
        return this.users
            .findById(id)
            .filter(user -> user.status() != UserStatus.TOMBSTONE)
            .isPresent();
    }

    @Override
    public OffsetPage<UserInfo> list(
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        Sort pageableSort = JpaQuerySortSpecifications.hasSorting(query) ? Sort.unsorted() : Sort.by("id");
        var pageable = PageRequest.of(page - 1, perPage, pageableSort);
        Specification<UserEntity> visible = (root, criteria, builder) ->
            builder.notEqual(root.get(UserEntity_.status), UserStatus.TOMBSTONE);
        Specification<UserEntity> authorizationSpec = this.listAuthorizationBinder.bind(authorization);
        Specification<UserEntity> clientFilter = this.listFilterBinder.bind(query.predicate());
        Specification<UserEntity> ordering = JpaQuerySortSpecifications.bind(query, this.listSchema);
        Specification<UserEntity> authorized = JpaQuerySpecifications.authorized(authorizationSpec, clientFilter);
        var result = this.users.findAll(visible.and(authorized).and(ordering), pageable);
        return new OffsetPage<>(
            result.map(JpaUserQueryRepository::info).getContent(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    private Optional<UserEntity> authorizedFind(
        UUID id,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        ObjectAuthorizationPredicateBinder<UserInfo, UserEntity> binder
    ) {
        Specification<UserEntity> target = (root, query, builder) ->
            builder.and(
                builder.equal(root.get(UserEntity_.id), id),
                builder.notEqual(root.get(UserEntity_.status), UserStatus.TOMBSTONE)
            );
        Specification<UserEntity> authorizationSpec = binder.bind(authorization);
        return this.users.findOne(target.and(authorizationSpec));
    }

    private static UserInfo info(UserEntity user) {
        UserProfile profile = UserProfile.of(
            user.emails(),
            Objects.requireNonNull(user.firstName()),
            Objects.requireNonNull(user.lastName())
        );
        return new UserInfo(
            user.id(),
            Objects.requireNonNull(user.username()),
            profile.firstName(),
            profile.lastName(),
            profile.emails(),
            profile.displayName(),
            user.status(),
            user.retainedAt()
        );
    }

    private static AuthenticationInfo authentication(UserEntity user) {
        UserProfile profile = UserProfile.of(
            null,
            Objects.requireNonNull(user.firstName()),
            Objects.requireNonNull(user.lastName())
        );
        return new AuthenticationInfo(
            user.id(),
            Objects.requireNonNull(user.username()),
            profile.displayName(),
            UserStatus.ACTIVE.equals(user.status()),
            user.passwordHash(),
            user.passwordChangeRequired(),
            user.credentialRevision()
        );
    }
}
