package io.taskmigo.ticket.discussion.application.api;

import io.taskmigo.foundation.DomainException;
import io.taskmigo.foundation.DomainFailureType;
import java.io.Serial;

/// Reports why a discussion or a comment cannot be read or added, without coupling the domain to HTTP.
public final class TicketDiscussionException extends DomainException {

    @Serial
    private static final long serialVersionUID = 1L;

    public TicketDiscussionException(DomainFailureType type, String message) {
        super(type, message);
    }
}
