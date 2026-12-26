package io.taskmigo.ticket.persistence;

import org.springframework.stereotype.Component;

/// Defines which comments of other people an Object Statement for the delete route may reach.
@Component
final class DeleteCommentQuerySchema extends CommentQuerySchema {

    @Override
    protected String operationId() {
        return "tickets.comments.delete";
    }
}
