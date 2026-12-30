package io.taskmigo.ticket.discussion.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.eav.value.application.EavInstanceService;
import io.taskmigo.query.QuerySchemaView;
import io.taskmigo.ticket.application.TicketAttributeSource;
import io.taskmigo.ticket.application.TicketQueryFieldCatalog;
import io.taskmigo.ticket.application.TicketRepository;
import io.taskmigo.ticket.field.application.TicketFieldRegistry;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("requirement:AUTHORIZATION-FR-0012")
@Tag("feature/access")
@Tag("feature/tickets")
class CommentAttributeSourceUnitTest {

    /**
     * Given: the schema of a comment operation and of a Ticket operation.
     * Expect: each is explained with the attributes of its own resource, never the comment as a missing Ticket.
     */
    @Test
    @DisplayName("explains comment operations with comments and Ticket operations with Tickets")
    void shouldOwnOnlyItsOwnOperationsWhenSchemaIsRead() {
        // Arrange
        var comments = new CommentAttributeSource(mock(TicketDiscussionRepository.class));
        var tickets = new TicketAttributeSource(
            mock(TicketRepository.class),
            mock(EavInstanceService.class),
            new TicketQueryFieldCatalog(mock(TicketFieldRegistry.class))
        );
        QuerySchemaView comment = mock(QuerySchemaView.class);
        QuerySchemaView ticket = mock(QuerySchemaView.class);
        when(comment.operation()).thenReturn("tickets.comments.delete");
        when(ticket.operation()).thenReturn("tickets.read");

        // Act + Assert
        assertThat(comments.owns(comment)).isTrue();
        assertThat(tickets.owns(comment)).isFalse();
        assertThat(comments.owns(ticket)).isFalse();
        assertThat(tickets.owns(ticket)).isTrue();
    }
}
