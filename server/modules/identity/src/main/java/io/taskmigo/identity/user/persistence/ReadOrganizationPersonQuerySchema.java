package io.taskmigo.identity.user.persistence;

import static io.taskmigo.query.QueryOperator.CONTAINS;
import static io.taskmigo.query.QueryOperator.EQ;
import static io.taskmigo.query.QueryOperator.NE;

import io.taskmigo.jpaquery.QueryField;
import io.taskmigo.jpaquery.QuerySchema;
import io.taskmigo.query.QueryFieldContext;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Component;

/// Defines the JPA query surface used to resolve a person of an Organization who is read.
@Component
final class ReadOrganizationPersonQuerySchema extends QuerySchema<UserEntity> {

    ReadOrganizationPersonQuerySchema() {
        super(UserEntity.class);
    }

    @Override
    protected String operationId() {
        return "identity.users.people.read";
    }

    @Override
    protected Collection<QueryField<UserEntity, ? extends Object>> staticFields() {
        return List.of(
            field(UserEntity_.id).operators(EQ, NE),
            field(UserEntity_.username).operators(EQ, NE, CONTAINS),
            field(UserEntity_.status).operators(EQ, NE)
        );
    }

    @Override
    protected Collection<QueryField<UserEntity, ? extends Object>> runtimeFields(QueryFieldContext context) {
        return List.of();
    }
}
