package io.taskmigo.authorization.log.persistence;

import static io.taskmigo.query.QueryOperator.CONTAINS;
import static io.taskmigo.query.QueryOperator.EQ;
import static io.taskmigo.query.QueryOperator.NE;

import io.taskmigo.authorization.log.AclLogStatement.Result;
import io.taskmigo.jpaquery.JpaQueryValueExpression;
import io.taskmigo.jpaquery.QueryField;
import io.taskmigo.jpaquery.QuerySchema;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryPath;
import io.taskmigo.query.TypeDescriptor;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Root;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Component;

/// Defines the JPA query surface for the Statements of one request.
///
/// The result of a Statement belongs to the request and not to the row of its version, so the query receives it as a
/// runtime field.
@Component
final class AclLogStatementsQuerySchema extends QuerySchema<AclLogStatementEntity> {

    private static final String RESULTS = "results";

    AclLogStatementsQuerySchema() {
        super(AclLogStatementEntity.class);
    }

    static QueryFieldContext context(Map<UUID, Result> results) {
        return new QueryFieldContext(
            Map.of(
                RESULTS,
                results
                    .entrySet()
                    .stream()
                    .collect(
                        Collectors.groupingBy(
                            Map.Entry::getValue,
                            Collectors.mapping(Map.Entry::getKey, Collectors.toUnmodifiableSet())
                        )
                    )
            )
        );
    }

    /// Orders the Statements that decided before the others, and then by result and code.
    Specification<AclLogStatementEntity> decidingFirst(Set<UUID> deciding, QueryFieldContext context) {
        return (root, query, builder) -> {
            Class<?> type = Objects.requireNonNull(query).getResultType();
            if (type != Long.class && type != long.class) {
                Expression<Integer> rank = builder
                    .<Integer>selectCase()
                    .when(root.get(AclLogStatementEntity_.id).in(deciding), 0)
                    .otherwise(1);
                query.orderBy(
                    builder.asc(rank),
                    builder.asc(new ResultExpression(context).resolve(root, query, builder)),
                    builder.asc(root.get(AclLogStatementEntity_.code)),
                    builder.asc(root.get(AclLogStatementEntity_.id))
                );
            }
            return builder.conjunction();
        };
    }

    @Override
    protected String operationId() {
        return "access-control.acl-logs.statements";
    }

    @Override
    protected Collection<QueryField<AclLogStatementEntity, ? extends Object>> staticFields() {
        return List.of(
            field(AclLogStatementEntity_.code).operators(EQ, NE, CONTAINS).sortable(),
            field(AclLogStatementEntity_.description).operators(EQ, NE, CONTAINS),
            field(AclLogStatementEntity_.effect).operators(EQ, NE).sortable(),
            field(AclLogStatementEntity_.scope).operators(EQ, NE).sortable()
        );
    }

    @Override
    protected Collection<QueryField<AclLogStatementEntity, ? extends Object>> runtimeFields(QueryFieldContext context) {
        return List.of(
            QueryField.dynamic(
                QueryPath.parse("result"),
                TypeDescriptor.of(Result.class),
                false,
                Result.class,
                new ResultExpression(context)
            )
                .operators(EQ, NE)
                .sortable()
        );
    }

    private record ResultExpression(
        QueryFieldContext context
    ) implements JpaQueryValueExpression<AclLogStatementEntity, Result> {
        @Override
        public Expression<Result> resolve(
            Root<AclLogStatementEntity> root,
            CriteriaQuery<?> query,
            CriteriaBuilder builder
        ) {
            CriteriaBuilder.Case<Result> cases = builder.selectCase();
            if (this.context.values().get(RESULTS) instanceof Map<?, ?> results) {
                for (Result result : Result.values()) {
                    if (results.get(result) instanceof Collection<?> versions) {
                        cases = cases.when(root.get(AclLogStatementEntity_.id).in(versions), builder.literal(result));
                    }
                }
            }
            return cases.otherwise(builder.literal(Result.OTHER_METHOD));
        }

        @Override
        public Class<Result> javaType() {
            return Result.class;
        }
    }
}
