package io.taskmigo.authorization.app;

import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryFieldDescriptor;
import io.taskmigo.query.QueryOperator;
import io.taskmigo.query.QueryPath;
import io.taskmigo.query.QuerySchemaView;
import io.taskmigo.query.TypeDescriptor;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Component;

/// Defines what Object Statements may read about an app. Apps are not stored, so the schema has no persistence binding.
@Component
final class ListAppsQuerySchema implements QuerySchemaView {

    static final QueryPath CODE = QueryPath.of("code");

    @Override
    public String operation() {
        return "apps.list";
    }

    @Override
    public Collection<QueryFieldDescriptor> fields(QueryFieldContext context) {
        return List.of(
            new QueryFieldDescriptor(
                CODE,
                TypeDescriptor.of(String.class),
                false,
                Set.of(QueryOperator.EQ, QueryOperator.NE, QueryOperator.CONTAINS)
            )
        );
    }
}
