package io.taskmigo.ticket.discussion.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/tickets")
class CommentPurgeServiceUnitTest {

    /**
     * Given: two expired comments of which the first cannot be purged.
     * Expect: the second is purged all the same, and the failure is reported.
     */
    @Tag("testcase:TICKETS-TC-0082:CKJgNUdq")
    @Test
    @DisplayName("purges the other comments when one fails")
    void shouldPurgeOthersWhenOneCommentFails() {
        // Arrange
        UUID broken = UUID.randomUUID();
        UUID fine = UUID.randomUUID();
        TicketDiscussionRepository discussions = mock(TicketDiscussionRepository.class);
        CommentPurgeStep step = mock(CommentPurgeStep.class);
        when(discussions.expiredComments(any(), anyInt())).thenReturn(List.of(broken, fine));
        when(step.purge(broken)).thenThrow(new IllegalStateException("Unreadable"));
        var service = new CommentPurgeServiceImpl(discussions, step, Clock.systemUTC());

        // Act + Assert
        assertThatThrownBy(service::purgeExpired).hasMessageContaining(broken.toString());
        verify(step).purge(fine);
    }
}
