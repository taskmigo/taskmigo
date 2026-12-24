package io.taskmigo.identity.group.persistence;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.application.GroupQueryRepository;
import io.taskmigo.identity.group.domain.Group;
import io.taskmigo.identity.persistence.query.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.identity.persistence.query.JpaQueryPredicateBinder;
import io.taskmigo.identity.persistence.query.ObjectAuthorizationPredicateBinder;
import io.taskmigo.identity.persistence.query.QueryPredicateBinder;
import io.taskmigo.jpaquery.JpaQuerySortSpecifications;
import io.taskmigo.jpaquery.JpaQuerySpecifications;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

/// Reads Group projections and binds client and authorization predicates through the list operation schema.
@Repository
public class JpaGroupQueryRepository implements GroupQueryRepository {

    private final JpaGroupRepository groups;
    private final ListGroupsQuerySchema listSchema;
    private final QueryPredicateBinder<GroupInfo, GroupEntity> queryBinder;
    private final ObjectAuthorizationPredicateBinder<GroupInfo, GroupEntity> objectBinder;
    private final ObjectAuthorizationPredicateBinder<GroupInfo, GroupEntity> readBinder;
    private final ObjectAuthorizationPredicateBinder<GroupInfo, GroupEntity> updateBinder;
    private final ObjectAuthorizationPredicateBinder<GroupInfo, GroupEntity> deleteBinder;

    JpaGroupQueryRepository(
        JpaGroupRepository groups,
        ListGroupsQuerySchema schema,
        ReadGroupQuerySchema readSchema,
        UpdateGroupQuerySchema updateSchema,
        DeleteGroupQuerySchema deleteSchema
    ) {
        this.groups = groups;
        this.listSchema = schema;
        this.queryBinder = new JpaQueryPredicateBinder<>(GroupInfo.class, schema);
        this.objectBinder = new JpaObjectAuthorizationPredicateBinder<>(GroupInfo.class, schema);
        this.readBinder = new JpaObjectAuthorizationPredicateBinder<>(GroupInfo.class, readSchema);
        this.updateBinder = new JpaObjectAuthorizationPredicateBinder<>(GroupInfo.class, updateSchema);
        this.deleteBinder = new JpaObjectAuthorizationPredicateBinder<>(GroupInfo.class, deleteSchema);
    }

    @Override
    public boolean exists(UUID id) {
        return this.groups.existsById(id);
    }

    @Override
    public boolean containsAll(Collection<UUID> ids) {
        Set<UUID> requested = Set.copyOf(ids);
        return this.groups.findAllById(requested).size() == requested.size();
    }

    @Override
    public Optional<GroupInfo> findForRead(UUID id, ObjectAuthorizationPredicate<GroupInfo> authorization) {
        return this.authorizedFind(id, authorization, this.readBinder).map(JpaGroupQueryRepository::info);
    }

    @Override
    public Optional<Group> findForUpdate(UUID id, ObjectAuthorizationPredicate<GroupInfo> authorization) {
        return this.authorizedFind(id, authorization, this.updateBinder).map(GroupEntity::toDomain);
    }

    @Override
    public Optional<Group> findForDelete(UUID id, ObjectAuthorizationPredicate<GroupInfo> authorization) {
        return this.authorizedFind(id, authorization, this.deleteBinder).map(GroupEntity::toDomain);
    }

    @Override
    public List<GroupInfo> findByIds(Collection<UUID> ids) {
        return this.groups.findDistinctByIdIn(ids).stream().map(JpaGroupQueryRepository::info).toList();
    }

    @Override
    public OffsetPage<GroupInfo> list(
        int page,
        int perPage,
        ListQuerySpec<GroupInfo> query,
        ObjectAuthorizationPredicate<GroupInfo> authorization
    ) {
        Sort pageableSort = JpaQuerySortSpecifications.hasSorting(query) ? Sort.unsorted() : Sort.by("id");
        var pageable = PageRequest.of(page - 1, perPage, pageableSort);
        Specification<GroupEntity> authorizationSpec = this.objectBinder.bind(authorization);
        Specification<GroupEntity> clientFilter = this.queryBinder.bind(query.predicate());
        Specification<GroupEntity> ordering = JpaQuerySortSpecifications.bind(query, this.listSchema);
        var result = this.groups.findAll(
            JpaQuerySpecifications.authorized(authorizationSpec, clientFilter).and(ordering),
            pageable
        );
        return new OffsetPage<>(
            result.map(JpaGroupQueryRepository::info).getContent(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    @Override
    public List<GroupInfo> findByCodes(Collection<String> codes) {
        return this.groups.findAllByCodeIn(codes).stream().map(JpaGroupQueryRepository::info).toList();
    }

    private Optional<GroupEntity> authorizedFind(
        UUID id,
        ObjectAuthorizationPredicate<GroupInfo> authorization,
        ObjectAuthorizationPredicateBinder<GroupInfo, GroupEntity> binder
    ) {
        Specification<GroupEntity> target = (root, query, builder) -> builder.equal(root.get(GroupEntity_.id), id);
        return this.groups.findOne(target.and(binder.bind(authorization)));
    }

    private static GroupInfo info(GroupEntity group) {
        return info(group, Set.of());
    }

    private static GroupInfo info(GroupEntity group, Set<UUID> ancestors) {
        if (ancestors.contains(group.id())) {
            return info(group, List.of());
        }
        Set<UUID> nextAncestors = new HashSet<>(ancestors);
        nextAncestors.add(group.id());
        List<GroupInfo> children = group
            .childGroups()
            .stream()
            .sorted((left, right) -> left.id().compareTo(right.id()))
            .map(child -> info(child, nextAncestors))
            .toList();
        return info(group, children);
    }

    private static GroupInfo info(GroupEntity group, List<GroupInfo> children) {
        return new GroupInfo(
            group.id(),
            group.code(),
            group.displayName(),
            group.description(),
            group.managed(),
            children
        );
    }
}
