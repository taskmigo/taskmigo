package io.taskmigo.authorization.role.persistence;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.querybinding.jpa.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.JpaQueryPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.ObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.QueryPredicateBinder;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.RoleQueryRepository;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.jpaquery.JpaQuerySortSpecifications;
import io.taskmigo.jpaquery.JpaQuerySpecifications;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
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

    JpaRoleQueryRepository(RoleRepository roles, ListRolesQuerySchema schema) {
        this.roles = roles;
        this.listSchema = schema;
        this.queryBinder = new JpaQueryPredicateBinder<>(RoleInfo.class, schema);
        this.objectBinder = new JpaObjectAuthorizationPredicateBinder<>(RoleInfo.class, schema);
    }

    @Override
    public boolean containsAll(Collection<UUID> ids) {
        Set<UUID> requested = Set.copyOf(ids);
        return this.roles.findAllById(requested).size() == requested.size();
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

    private static RoleInfo info(RoleEntity role) {
        return info(role, Set.of());
    }

    private static RoleInfo info(RoleEntity role, Set<UUID> ancestors) {
        if (ancestors.contains(role.id())) {
            return new RoleInfo(role.id(), role.code(), role.displayName(), role.description(), List.of());
        }
        Set<UUID> nextAncestors = new HashSet<>(ancestors);
        nextAncestors.add(role.id());
        List<RoleInfo> children = role
            .childRoles()
            .stream()
            .sorted((left, right) -> left.id().compareTo(right.id()))
            .map(child -> info(child, nextAncestors))
            .toList();
        return new RoleInfo(role.id(), role.code(), role.displayName(), role.description(), children);
    }
}
