package io.taskmigo.authorization.role.persistence;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.querybinding.jpa.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.JpaQueryPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.ObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.QueryPredicateBinder;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.RoleQueryRepository;
import io.taskmigo.authorization.role.domain.Role;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.jpaquery.JpaQuerySortSpecifications;
import io.taskmigo.jpaquery.JpaQuerySpecifications;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

/// Reads Role projections and binds client and authorization predicates through the list operation schema.
@Repository
public class JpaRoleQueryRepository implements RoleQueryRepository {

    private final RoleRepository roles;
    private final ListRolesQuerySchema listSchema;
    private final QueryPredicateBinder<RoleInfo, RoleEntity> queryBinder;
    private final ObjectAuthorizationPredicateBinder<RoleInfo, RoleEntity> objectBinder;
    private final ObjectAuthorizationPredicateBinder<RoleInfo, RoleEntity> readBinder;
    private final ObjectAuthorizationPredicateBinder<RoleInfo, RoleEntity> updateBinder;
    private final ObjectAuthorizationPredicateBinder<RoleInfo, RoleEntity> deleteBinder;

    JpaRoleQueryRepository(
        RoleRepository roles,
        ListRolesQuerySchema schema,
        ReadRoleQuerySchema readSchema,
        UpdateRoleQuerySchema updateSchema,
        DeleteRoleQuerySchema deleteSchema
    ) {
        this.roles = roles;
        this.listSchema = schema;
        this.queryBinder = new JpaQueryPredicateBinder<>(RoleInfo.class, schema);
        this.objectBinder = new JpaObjectAuthorizationPredicateBinder<>(RoleInfo.class, schema);
        this.readBinder = new JpaObjectAuthorizationPredicateBinder<>(RoleInfo.class, readSchema);
        this.updateBinder = new JpaObjectAuthorizationPredicateBinder<>(RoleInfo.class, updateSchema);
        this.deleteBinder = new JpaObjectAuthorizationPredicateBinder<>(RoleInfo.class, deleteSchema);
    }

    @Override
    public boolean containsAll(Collection<UUID> ids) {
        Set<UUID> requested = Set.copyOf(ids);
        return this.roles.findAllById(requested).size() == requested.size();
    }

    @Override
    public Optional<RoleInfo> findForRead(UUID id, ObjectAuthorizationPredicate<RoleInfo> authorization) {
        return this.authorizedFind(id, authorization, this.readBinder).map(JpaRoleQueryRepository::info);
    }

    @Override
    public Optional<Role> findForUpdate(UUID id, ObjectAuthorizationPredicate<RoleInfo> authorization) {
        return this.authorizedFind(id, authorization, this.updateBinder).map(RoleEntity::toDomain);
    }

    @Override
    public Optional<Role> findForDelete(UUID id, ObjectAuthorizationPredicate<RoleInfo> authorization) {
        return this.authorizedFind(id, authorization, this.deleteBinder).map(RoleEntity::toDomain);
    }

    @Override
    public boolean installedRoleHas(UUID statementId) {
        return this.roles.existsByManagedTrueAndStatementIdsContains(statementId);
    }

    @Override
    public Map<UUID, Set<UUID>> statementIdsByRole(Collection<UUID> ids) {
        return this.roles
            .findDistinctByIdIn(ids)
            .stream()
            .collect(Collectors.toUnmodifiableMap(RoleEntity::id, RoleEntity::statementIds));
    }

    @Override
    public OffsetPage<RoleInfo> list(
        int page,
        int perPage,
        ListQuerySpec<RoleInfo> query,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    ) {
        Sort pageableSort = JpaQuerySortSpecifications.hasSorting(query) ? Sort.unsorted() : Sort.by("id");
        var pageable = PageRequest.of(page - 1, perPage, pageableSort);
        Specification<RoleEntity> authorizationSpec = this.objectBinder.bind(authorization);
        Specification<RoleEntity> clientFilter = this.queryBinder.bind(query.predicate());
        Specification<RoleEntity> ordering = JpaQuerySortSpecifications.bind(query, this.listSchema);
        var result = this.roles.findAll(
            JpaQuerySpecifications.authorized(authorizationSpec, clientFilter).and(ordering),
            pageable
        );
        return new OffsetPage<>(
            result.map(JpaRoleQueryRepository::info).getContent(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    @Override
    public List<RoleInfo> findByIds(Collection<UUID> ids) {
        return this.roles.findAllByIdIn(ids).stream().map(JpaRoleQueryRepository::info).toList();
    }

    @Override
    public List<RoleInfo> findByCodes(Collection<String> codes) {
        return this.roles.findAllByCodeIn(codes).stream().map(JpaRoleQueryRepository::info).toList();
    }

    private Optional<RoleEntity> authorizedFind(
        UUID id,
        ObjectAuthorizationPredicate<RoleInfo> authorization,
        ObjectAuthorizationPredicateBinder<RoleInfo, RoleEntity> binder
    ) {
        Specification<RoleEntity> target = (root, query, builder) -> builder.equal(root.get(RoleEntity_.id), id);
        return this.roles.findOne(target.and(binder.bind(authorization)));
    }

    private static RoleInfo info(RoleEntity role) {
        return info(role, Set.of());
    }

    private static RoleInfo info(RoleEntity role, Set<UUID> ancestors) {
        if (ancestors.contains(role.id())) {
            return info(role, List.of());
        }
        Set<UUID> nextAncestors = new HashSet<>(ancestors);
        nextAncestors.add(role.id());
        List<RoleInfo> children = role
            .childRoles()
            .stream()
            .sorted((left, right) -> left.id().compareTo(right.id()))
            .map(child -> info(child, nextAncestors))
            .toList();
        return info(role, children);
    }

    private static RoleInfo info(RoleEntity role, List<RoleInfo> children) {
        return new RoleInfo(role.id(), role.code(), role.displayName(), role.description(), role.managed(), children);
    }
}
