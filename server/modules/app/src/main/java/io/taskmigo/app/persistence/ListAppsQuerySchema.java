package io.taskmigo.app.persistence;

import static io.taskmigo.query.QueryOperator.CONTAINS;
import static io.taskmigo.query.QueryOperator.EQ;
import static io.taskmigo.query.QueryOperator.NE;

import io.taskmigo.jpaquery.QueryField;
import io.taskmigo.jpaquery.QuerySchema;
import io.taskmigo.query.QueryFieldContext;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Component;

/// Defines what Object Statements may read in the list-apps operation.
@Component
final class ListAppsQuerySchema extends QuerySchema<AppObjectEntity> {

    ListAppsQuerySchema() {
        super(AppObjectEntity.class);
    }

    @Override
    protected String operationId() {
        return "apps.list";
    }

    @Override
    protected Collection<QueryField<AppObjectEntity, ? extends Object>> staticFields() {
        return List.of(field(AppObjectEntity_.code).operators(EQ, NE, CONTAINS));
    }

    @Override
    protected Collection<QueryField<AppObjectEntity, ? extends Object>> runtimeFields(QueryFieldContext context) {
        return List.of();
    }
}
