package io.taskmigo.authorization.role.persistence;

import static io.taskmigo.query.QueryOperator.CONTAINS;
import static io.taskmigo.query.QueryOperator.EQ;
import static io.taskmigo.query.QueryOperator.NE;

import io.taskmigo.jpaquery.QueryField;
import io.taskmigo.jpaquery.QuerySchema;
import io.taskmigo.query.QueryFieldContext;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Component;

/// Defines the JPA query surface used to resolve a Role for deletion.
@Component
final class DeleteRoleQuerySchema extends QuerySchema<RoleEntity> {

    DeleteRoleQuerySchema() {
        super(RoleEntity.class);
    }

    @Override
    protected String operationId() {
        return "access-control.roles.delete";
    }

    @Override
    protected Collection<QueryField<RoleEntity, ? extends Object>> staticFields() {
        return List.of(
            field(RoleEntity_.id).operators(EQ, NE),
            field(RoleEntity_.code).operators(EQ, NE, CONTAINS),
            field(RoleEntity_.displayName).operators(EQ, NE, CONTAINS),
            field(RoleEntity_.description).operators(EQ, NE, CONTAINS),
            field(RoleEntity_.managed).operators(EQ, NE)
        );
    }

    @Override
    protected Collection<QueryField<RoleEntity, ? extends Object>> runtimeFields(QueryFieldContext context) {
        return List.of();
    }
}
