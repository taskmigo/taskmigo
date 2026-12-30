package io.taskmigo.web.api.v0.ticket;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.ConditionFunctions;
import io.taskmigo.query.QueryFieldContext;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.servlet.HandlerMapping;

@Tag("feature/search")
@Tag("feature/tickets")
class TicketQueryFieldContextSourceUnitTest {

    @Test
    @DisplayName("all Ticket operations use the same registry namespace independent of URI and type")
    void shouldResolveSharedSnapshot() {
        TicketQueryFieldContextSource source = new TicketQueryFieldContextSource();
        QueryFieldContext snapshot = new QueryFieldContext(Map.of("scope", "registry"));
        MockHttpServletRequest request = decided(snapshot);
        request.setParameter("ticketTypeId", UUID.randomUUID().toString());
        request.setAttribute(
            HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE,
            Map.of("ticketId", UUID.randomUUID().toString())
        );

        for (String operation : List.of("tickets.list", "tickets.read", "tickets.update")) {
            assertThat(source.supports(operation)).isTrue();
            assertThat(source.resolve(operation, new ServletWebRequest(request))).isSameAs(snapshot);
            assertThat(source.resolve(operation, new ServletWebRequest(decided(snapshot)))).isSameAs(snapshot);
        }
        assertThat(source.supports("users.list")).isFalse();
        assertThatThrownBy(() ->
            source.resolve("tickets.list", new ServletWebRequest(new MockHttpServletRequest()))
        ).isInstanceOf(IllegalStateException.class);
    }

    private static MockHttpServletRequest decided(QueryFieldContext fields) {
        AuthorizationContext context = mock(AuthorizationContext.class);
        when(context.evidence()).thenReturn(
            new AuthorizationEvidence(
                new AuthorizationPrincipal(UUID.randomUUID(), "alice"),
                new AuthorizationRequest("GET", "/api/v0/tickets", Map.of()),
                List.of(),
                true,
                fields,
                mock(ConditionFunctions.class)
            )
        );
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setAttribute(AuthorizationContext.ATTRIBUTE, context);
        return request;
    }
}
