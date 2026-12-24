package io.taskmigo.authorization.log.persistence;

import io.taskmigo.authorization.log.AclLogDetail.Input;
import io.taskmigo.authorization.log.AclLogDetail.ObjectReading;
import io.taskmigo.authorization.log.AclLogEntryInfo;
import io.taskmigo.authorization.log.AclLogStatement;
import io.taskmigo.authorization.log.AclLogStatement.Result;
import io.taskmigo.authorization.log.application.AclLogQueryRepository;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.querybinding.jpa.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.JpaQueryPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.ObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.QueryPredicateBinder;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.jpaquery.JpaQuerySortSpecifications;
import io.taskmigo.jpaquery.JpaQuerySpecifications;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryFieldContext;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

/// Reads the ACL log with database-side authorization, filtering, sorting and pagination.
@Repository
public class JpaAclLogQueryRepository implements AclLogQueryRepository {

    private static final Sort NEWEST_FIRST = Sort.by(Sort.Order.desc("occurredAt"), Sort.Order.desc("id"));

    private final JpaAclLogEntryRepository entries;
    private final JpaAclLogAccessRepository accesses;
    private final JpaAclLogStatementRepository statements;
    private final AclLogJson json;
    private final ListAclLogsQuerySchema listSchema;
    private final AclLogStatementsQuerySchema statementsSchema;
    private final QueryPredicateBinder<AclLogEntryInfo, AclLogEntryEntity> listFilter;
    private final ObjectAuthorizationPredicateBinder<AclLogEntryInfo, AclLogEntryEntity> listAuthorization;
    private final ObjectAuthorizationPredicateBinder<AclLogEntryInfo, AclLogEntryEntity> readAuthorization;
    private final QueryPredicateBinder<AclLogStatement, AclLogStatementEntity> statementsFilter;

    JpaAclLogQueryRepository(
        JpaAclLogEntryRepository entries,
        JpaAclLogAccessRepository accesses,
        JpaAclLogStatementRepository statements,
        AclLogJson json,
        ListAclLogsQuerySchema listSchema,
        ReadAclLogsQuerySchema readSchema,
        AclLogStatementsQuerySchema statementsSchema
    ) {
        this.entries = entries;
        this.accesses = accesses;
        this.statements = statements;
        this.json = json;
        this.listSchema = listSchema;
        this.statementsSchema = statementsSchema;
        this.listFilter = new JpaQueryPredicateBinder<>(AclLogEntryInfo.class, listSchema);
        this.listAuthorization = new JpaObjectAuthorizationPredicateBinder<>(AclLogEntryInfo.class, listSchema);
        this.readAuthorization = new JpaObjectAuthorizationPredicateBinder<>(AclLogEntryInfo.class, readSchema);
        this.statementsFilter = new JpaQueryPredicateBinder<>(AclLogStatement.class, statementsSchema);
    }

    @Override
    public OffsetPage<AclLogEntryInfo> list(
        int page,
        int perPage,
        ListQuerySpec<AclLogEntryInfo> query,
        ObjectAuthorizationPredicate<AclLogEntryInfo> authorization
    ) {
        Sort sort = JpaQuerySortSpecifications.hasSorting(query) ? Sort.unsorted() : NEWEST_FIRST;
        var result = this.entries.findAll(
            JpaQuerySpecifications.authorized(
                this.listAuthorization.bind(authorization),
                this.listFilter.bind(query.predicate())
            ).and(JpaQuerySortSpecifications.bind(query, this.listSchema)),
            PageRequest.of(page - 1, perPage, sort)
        );
        return new OffsetPage<>(
            result.map(AclLogEntryEntity::info).getContent(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    @Override
    public Optional<AclLogEntryInfo> find(UUID requestId) {
        return this.entries.findById(requestId).map(AclLogEntryEntity::info);
    }

    @Override
    public Optional<StoredEntry> find(UUID requestId, ObjectAuthorizationPredicate<AclLogEntryInfo> authorization) {
        Specification<AclLogEntryEntity> target = (root, _, builder) ->
            builder.equal(root.get(AclLogEntryEntity_.id), requestId);
        return this.entries.findOne(target.and(this.readAuthorization.bind(authorization))).map(this::stored);
    }

    @Override
    public Map<UUID, StatementInfo> versions(Collection<UUID> ids) {
        return this.statements
            .findAllById(ids)
            .stream()
            .collect(Collectors.toMap(AclLogStatementEntity::getId, AclLogStatementEntity::info));
    }

    @Override
    public OffsetPage<UUID> versions(
        Map<UUID, Result> results,
        Set<UUID> deciding,
        int page,
        int perPage,
        ListQuerySpec<AclLogStatement> query
    ) {
        QueryFieldContext context = AclLogStatementsQuerySchema.context(results);
        Specification<AclLogStatementEntity> listed = (root, _, _) ->
            root.get(AclLogStatementEntity_.id).in(results.keySet());
        Specification<AclLogStatementEntity> ordering = JpaQuerySortSpecifications.hasSorting(query)
            ? JpaQuerySortSpecifications.bind(
                  new ListQuerySpec<>(query.predicate(), context, query.sorting()),
                  this.statementsSchema
              )
            : this.statementsSchema.decidingFirst(deciding, context);
        var result = this.statements.findAll(
            listed.and(this.statementsFilter.bind(query.predicate(), context)).and(ordering),
            PageRequest.of(page - 1, perPage)
        );
        return new OffsetPage<>(
            result.map(AclLogStatementEntity::getId).getContent(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    private StoredEntry stored(AclLogEntryEntity row) {
        var access = this.json.readAccess(this.accesses.findById(row.accessId).orElseThrow().contentJson);
        return new StoredEntry(
            row.info(),
            access.roles(),
            access.groups(),
            new ObjectReading(row.objectState, row.objectId, this.json.readObject(row.objectValuesJson)),
            new Input(
                row.url,
                this.json.readHeaders(row.requestHeadersJson),
                row.cookies,
                this.json.readBody(row.requestBodyJson),
                this.json.readHeaders(row.responseHeadersJson)
            ),
            access.statements(),
            this.json.readEvaluations(row.evaluationsJson)
        );
    }
}
