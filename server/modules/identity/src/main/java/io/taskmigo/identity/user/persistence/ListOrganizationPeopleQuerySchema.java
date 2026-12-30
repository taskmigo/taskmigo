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

/// Defines the JPA query surface for listing the people of an Organization.
@Component
final class ListOrganizationPeopleQuerySchema extends QuerySchema<UserEntity> {

    ListOrganizationPeopleQuerySchema() {
        super(UserEntity.class);
    }

    @Override
    protected String operationId() {
        return "identity.users.people.list";
    }

    @Override
    protected Collection<QueryField<UserEntity, ? extends Object>> staticFields() {
        return List.of(
            field(UserEntity_.id).operators(EQ, NE).sortable(),
            field(UserEntity_.username).operators(EQ, NE, CONTAINS).sortable(),
            field(UserEntity_.firstName).operators(EQ, NE, CONTAINS).sortable(),
            field(UserEntity_.lastName).operators(EQ, NE, CONTAINS).sortable(),
            field(UserEntity_.status).operators(EQ, NE).sortable()
        );
    }

    @Override
    protected Collection<QueryField<UserEntity, ? extends Object>> runtimeFields(QueryFieldContext context) {
        return List.of();
    }
}
