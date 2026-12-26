package io.taskmigo.ticket.persistence;

import org.springframework.stereotype.Component;

/// Defines which comments of other people an Object Statement for the update route may reach.
@Component
final class UpdateCommentQuerySchema extends CommentQuerySchema {

    @Override
    protected String operationId() {
        return "tickets.comments.update";
    }
}
