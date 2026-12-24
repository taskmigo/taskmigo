package io.taskmigo.identity.group.persistence;

import static io.taskmigo.query.QueryOperator.CONTAINS;
import static io.taskmigo.query.QueryOperator.EQ;
import static io.taskmigo.query.QueryOperator.NE;

import io.taskmigo.jpaquery.QueryField;
import io.taskmigo.jpaquery.QuerySchema;
import io.taskmigo.query.QueryFieldContext;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Component;

/// Defines the JPA query surface used to resolve a Group for deletion.
@Component
final class DeleteGroupQuerySchema extends QuerySchema<GroupEntity> {

    DeleteGroupQuerySchema() {
        super(GroupEntity.class);
    }

    @Override
    protected String operationId() {
        return "identity.groups.delete";
    }

    @Override
    protected Collection<QueryField<GroupEntity, ? extends Object>> staticFields() {
        return List.of(
            field(GroupEntity_.id).operators(EQ, NE),
            field(GroupEntity_.code).operators(EQ, NE, CONTAINS),
            field(GroupEntity_.displayName).operators(EQ, NE, CONTAINS),
            field(GroupEntity_.description).operators(EQ, NE, CONTAINS),
            field(GroupEntity_.managed).operators(EQ, NE)
        );
    }

    @Override
    protected Collection<QueryField<GroupEntity, ? extends Object>> runtimeFields(QueryFieldContext context) {
        return List.of();
    }
}
