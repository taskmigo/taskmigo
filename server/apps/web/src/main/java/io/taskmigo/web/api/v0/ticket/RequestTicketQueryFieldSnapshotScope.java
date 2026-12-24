package io.taskmigo.web.api.v0.ticket;

import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.ticket.application.api.TicketQueryFieldSnapshotScope;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;

/// Shares one Ticket field snapshot within a request, so that authorizing and answering it see the same fields.
///
/// Without this, every Object Statement and every query operation of a request reads the whole registry again.
@Component
final class RequestTicketQueryFieldSnapshotScope implements TicketQueryFieldSnapshotScope {

    private static final String ATTRIBUTE = RequestTicketQueryFieldSnapshotScope.class.getName();

    @Override
    public QueryFieldContext snapshot(Supplier<QueryFieldContext> take) {
        RequestAttributes request = RequestContextHolder.getRequestAttributes();
        if (request == null) {
            return take.get();
        }
        if (request.getAttribute(ATTRIBUTE, RequestAttributes.SCOPE_REQUEST) instanceof QueryFieldContext snapshot) {
            return snapshot;
        }
        QueryFieldContext snapshot = take.get();
        request.setAttribute(ATTRIBUTE, snapshot, RequestAttributes.SCOPE_REQUEST);
        return snapshot;
    }
}
