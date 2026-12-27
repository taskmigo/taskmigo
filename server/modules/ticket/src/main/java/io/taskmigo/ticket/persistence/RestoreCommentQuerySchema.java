package io.taskmigo.ticket.persistence;

import org.springframework.stereotype.Component;

/// Defines which comments of other people an Object Statement for the restore route may reach.
@Component
final class RestoreCommentQuerySchema extends CommentQuerySchema {

    @Override
    protected String operationId() {
        return "tickets.comments.restore";
    }
}
