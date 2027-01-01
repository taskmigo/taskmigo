package io.taskmigo.email.server.persistence;

import static io.taskmigo.query.QueryOperator.EQ;
import static io.taskmigo.query.QueryOperator.NE;

import io.taskmigo.jpaquery.QueryField;
import io.taskmigo.jpaquery.QuerySchema;
import io.taskmigo.query.QueryFieldContext;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Component;

/// Defines what Object Statements may name about the mail server configuration.
@Component
final class MailServerQuerySchema extends QuerySchema<MailServerEntity> {

    public static final String OPERATION = "email.server";

    MailServerQuerySchema() {
        super(MailServerEntity.class);
    }

    @Override
    protected String operationId() {
        return OPERATION;
    }

    @Override
    protected Collection<QueryField<MailServerEntity, ? extends Object>> staticFields() {
        return List.of(field(MailServerEntity_.id).operators(EQ, NE));
    }

    @Override
    protected Collection<QueryField<MailServerEntity, ? extends Object>> runtimeFields(QueryFieldContext context) {
        return List.of();
    }
}
