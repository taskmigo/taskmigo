package io.taskmigo.authorization.log.persistence;

import static io.taskmigo.query.QueryOperator.CONTAINS;
import static io.taskmigo.query.QueryOperator.EQ;
import static io.taskmigo.query.QueryOperator.GT;
import static io.taskmigo.query.QueryOperator.GTE;
import static io.taskmigo.query.QueryOperator.LT;
import static io.taskmigo.query.QueryOperator.LTE;
import static io.taskmigo.query.QueryOperator.NE;

import io.taskmigo.jpaquery.QueryField;
import io.taskmigo.jpaquery.QuerySchema;
import io.taskmigo.query.QueryFieldContext;
import java.util.Collection;
import java.util.List;

/// Defines what filters, sorting and Object Statements can use of an entry.
abstract class AclLogEntryQuerySchema extends QuerySchema<AclLogEntryEntity> {

    AclLogEntryQuerySchema() {
        super(AclLogEntryEntity.class);
    }

    @Override
    protected final Collection<QueryField<AclLogEntryEntity, ? extends Object>> staticFields() {
        return List.of(
            field(AclLogEntryEntity_.id).operators(EQ, NE).sortable(),
            field(AclLogEntryEntity_.occurredAt).operators(EQ, NE, GT, GTE, LT, LTE).sortable(),
            field(AclLogEntryEntity_.actorId).operators(EQ, NE),
            field(AclLogEntryEntity_.actorUsername).operators(EQ, NE, CONTAINS).sortable(),
            field(AclLogEntryEntity_.actorName).operators(EQ, NE, CONTAINS).sortable(),
            field(AclLogEntryEntity_.method).operators(EQ, NE, CONTAINS).sortable(),
            field(AclLogEntryEntity_.path).operators(EQ, NE, CONTAINS).sortable(),
            field(AclLogEntryEntity_.status).operators(EQ, NE, GT, GTE, LT, LTE).sortable(),
            field(AclLogEntryEntity_.allowed).operators(EQ, NE).sortable()
        );
    }

    @Override
    protected final Collection<QueryField<AclLogEntryEntity, ? extends Object>> runtimeFields(
        QueryFieldContext context
    ) {
        return List.of();
    }
}
