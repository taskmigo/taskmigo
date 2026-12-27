package io.taskmigo.ticket.persistence;

import static io.taskmigo.query.QueryOperator.EQ;
import static io.taskmigo.query.QueryOperator.NE;

import io.taskmigo.jpaquery.QueryField;
import io.taskmigo.jpaquery.QuerySchema;
import io.taskmigo.query.QueryFieldContext;
import java.util.Collection;
import java.util.List;

/// The fields of a comment that Object Statements can read. The text is not one of them.
abstract class CommentQuerySchema extends QuerySchema<TicketCommentEntity> {

    CommentQuerySchema() {
        super(TicketCommentEntity.class);
    }

    @Override
    protected final Collection<QueryField<TicketCommentEntity, ? extends Object>> staticFields() {
        return List.of(
            field(TicketCommentEntity_.id).operators(EQ, NE),
            field(TicketCommentEntity_.discussionId).operators(EQ, NE),
            field(TicketCommentEntity_.createdBy).operators(EQ, NE)
        );
    }

    @Override
    protected final Collection<QueryField<TicketCommentEntity, ? extends Object>> runtimeFields(
        QueryFieldContext context
    ) {
        return List.of();
    }
}
