package io.taskmigo.authorization.statement.persistence;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.querybinding.jpa.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.JpaQueryPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.ObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.QueryPredicateBinder;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.application.StatementQueryRepository;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.jpaquery.JpaQuerySortSpecifications;
import io.taskmigo.jpaquery.JpaQuerySpecifications;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

/// Reads Statement projections and binds client and authorization predicates through the list operation schema.
@Repository
public class JpaStatementQueryRepository implements StatementQueryRepository {

    private final StatementRepository statements;
    private final ListStatementsQuerySchema listSchema;
    private final QueryPredicateBinder<StatementInfo, StatementEntity> queryBinder;
    private final ObjectAuthorizationPredicateBinder<StatementInfo, StatementEntity> objectBinder;

    JpaStatementQueryRepository(StatementRepository statements, ListStatementsQuerySchema schema) {
        this.statements = statements;
        this.listSchema = schema;
        this.queryBinder = new JpaQueryPredicateBinder<>(StatementInfo.class, schema);
        this.objectBinder = new JpaObjectAuthorizationPredicateBinder<>(StatementInfo.class, schema);
    }

    @Override
    public Set<UUID> owned(AccessScope accessScope, Collection<UUID> ids) {
        return ids.isEmpty()
            ? Set.of()
            : this.statements
                  .findAllByAccessScopeIdAndIdIn(accessScope.id(), ids)
                  .stream()
                  .map(StatementEntity::id)
                  .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    public boolean containsAll(AccessScope accessScope, Collection<UUID> ids) {
        Set<UUID> requested = Set.copyOf(ids);
        return this.statements.countByAccessScopeIdAndIdIn(accessScope.id(), requested) == requested.size();
    }

    @Override
    public List<StatementInfo> findByIds(Collection<UUID> ids) {
        return this.statements.findAllByIdIn(ids).stream().map(StatementEntity::info).toList();
    }

    @Override
    public List<StatementInfo> askingForRoles(AccessScope accessScope) {
        return this.statements
            .findAllByAccessScopeIdAndPolicyContaining(accessScope.id(), "rolesOf")
            .stream()
            .map(StatementEntity::info)
            .toList();
    }

    @Override
    public OffsetPage<StatementInfo> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<StatementInfo> query,
        ObjectAuthorizationPredicate<StatementInfo> authorization
    ) {
        Sort pageableSort = JpaQuerySortSpecifications.hasSorting(query) ? Sort.unsorted() : Sort.by("id");
        var pageable = PageRequest.of(page - 1, perPage, pageableSort);
        Specification<StatementEntity> authorizationSpec = this.objectBinder.bind(authorization);
        Specification<StatementEntity> clientFilter = this.queryBinder.bind(query.predicate());
        Specification<StatementEntity> ordering = JpaQuerySortSpecifications.bind(query, this.listSchema);
        Specification<StatementEntity> owned = (root, _, builder) ->
            builder.equal(root.get(StatementEntity_.accessScopeId), accessScope.id());
        var result = this.statements.findAll(
            owned.and(JpaQuerySpecifications.authorized(authorizationSpec, clientFilter)).and(ordering),
            pageable
        );
        return new OffsetPage<>(
            result.map(StatementEntity::info).getContent(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }
}
