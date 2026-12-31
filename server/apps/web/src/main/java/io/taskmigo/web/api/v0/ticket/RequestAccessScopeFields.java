package io.taskmigo.web.api.v0.ticket;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.AccessScopeFields;
import io.taskmigo.query.QueryFieldContext;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;

/// Reads the Ticket Fields of an Organization or Project once within a request, so that authorizing and answering it see the same
/// ones.
///
/// Without this, every decision that a request needs reads the whole registry again. A later request must see new Fields,
/// so nothing is kept longer.
@Component
@Primary
final class RequestAccessScopeFields implements AccessScopeFields {

    private static final String ATTRIBUTE = RequestAccessScopeFields.class.getName() + ".";

    private final AccessScopeFields registry;

    RequestAccessScopeFields(@Qualifier("ticketQueryFieldCatalog") AccessScopeFields registry) {
        this.registry = registry;
    }

    @Override
    public QueryFieldContext in(AccessScope accessScope) {
        RequestAttributes request = RequestContextHolder.getRequestAttributes();
        if (request == null) {
            return this.registry.in(accessScope);
        }
        String attribute = ATTRIBUTE + accessScope.id();
        if (request.getAttribute(attribute, RequestAttributes.SCOPE_REQUEST) instanceof QueryFieldContext known) {
            return known;
        }
        QueryFieldContext fields = this.registry.in(accessScope);
        request.setAttribute(attribute, fields, RequestAttributes.SCOPE_REQUEST);
        return fields;
    }

    /// Reads together what the request does not hold yet.
    @Override
    public Map<AccessScope, QueryFieldContext> inAll(Collection<AccessScope> accessScopes) {
        RequestAttributes request = RequestContextHolder.getRequestAttributes();
        if (request == null) {
            return this.registry.inAll(accessScopes);
        }
        Map<AccessScope, QueryFieldContext> fields = new LinkedHashMap<>();
        accessScopes.forEach(accessScope -> {
            if (
                request.getAttribute(ATTRIBUTE + accessScope.id(), RequestAttributes.SCOPE_REQUEST) instanceof
                    QueryFieldContext known
            ) {
                fields.put(accessScope, known);
            }
        });
        this.registry
            .inAll(
                accessScopes
                    .stream()
                    .filter(accessScope -> !fields.containsKey(accessScope))
                    .toList()
            )
            .forEach((accessScope, read) -> {
                request.setAttribute(ATTRIBUTE + accessScope.id(), read, RequestAttributes.SCOPE_REQUEST);
                fields.put(accessScope, read);
            });
        return fields;
    }
}
