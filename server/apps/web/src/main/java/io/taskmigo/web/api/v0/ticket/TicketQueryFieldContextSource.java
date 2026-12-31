package io.taskmigo.web.api.v0.ticket;

import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.web.api.support.query.QueryFieldContextSource;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.context.request.RequestAttributes;

/// Answers a Ticket request with the Fields of the Organization or Project in which it was decided, exactly as Statements saw them.
///
/// The Fields do not depend on the requested Ticket or Type.
@Component
final class TicketQueryFieldContextSource implements QueryFieldContextSource {

    private static final Set<String> OPERATIONS = Set.of(
        "tickets.list",
        "tickets.read",
        "tickets.update",
        "tickets.history"
    );

    @Override
    public boolean supports(String operation) {
        return OPERATIONS.contains(operation);
    }

    @Override
    public QueryFieldContext resolve(String operation, NativeWebRequest request) {
        if (!this.supports(operation)) {
            throw new IllegalArgumentException("Unsupported Ticket query operation: " + operation);
        }
        var evidence =
            request.getAttribute(AuthorizationContext.ATTRIBUTE, RequestAttributes.SCOPE_REQUEST) instanceof
                AuthorizationContext context
                ? context.evidence()
                : null;
        if (evidence == null) {
            throw new IllegalStateException("The Organization of the request was not decided");
        }
        return evidence.fields();
    }
}
