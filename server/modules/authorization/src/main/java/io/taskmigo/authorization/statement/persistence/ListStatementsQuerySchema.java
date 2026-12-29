package io.taskmigo.authorization.statement.persistence;

import static io.taskmigo.query.QueryOperator.CONTAINS;
import static io.taskmigo.query.QueryOperator.EQ;
import static io.taskmigo.query.QueryOperator.NE;

import io.taskmigo.jpaquery.QueryField;
import io.taskmigo.jpaquery.QuerySchema;
import io.taskmigo.query.QueryFieldContext;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Component;

/// Defines the JPA query surface for the list-statements operation.
@Component
final class ListStatementsQuerySchema extends QuerySchema<StatementEntity> {

    ListStatementsQuerySchema() {
        super(StatementEntity.class);
    }

    @Override
    protected String operationId() {
        return "access-control.statements.list";
    }

    @Override
    protected Collection<QueryField<StatementEntity, ? extends Object>> staticFields() {
        return List.of(
            field(StatementEntity_.id).operators(EQ, NE).sortable(),
            field(StatementEntity_.code).operators(EQ, NE, CONTAINS).sortable(),
            field(StatementEntity_.description).operators(EQ, NE, CONTAINS).sortable(),
            field(StatementEntity_.method).operators(EQ, NE, CONTAINS).sortable(),
            field(StatementEntity_.path).operators(EQ, NE, CONTAINS).sortable(),
            field(StatementEntity_.uiResource).operators(EQ, NE, CONTAINS).sortable()
        );
    }

    @Override
    protected Collection<QueryField<StatementEntity, ? extends Object>> runtimeFields(QueryFieldContext context) {
        return List.of();
    }
}
