package io.taskmigo.worker.retention;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import io.taskmigo.ticket.discussion.application.api.CommentPurgeService;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.scheduling.annotation.Scheduled;

@Tag("feature/tickets")
class CommentPurgeJobUnitTest {

    /**
     * Verifies that the job purges expired comments every hour.
     *
     * Given: the job and a purge service.
     * Expect: a run purges, and the schedule has a fixed delay of one hour.
     */
    @Test
    @DisplayName("purges expired comments every hour")
    void shouldPurgeExpiredCommentsWhenJobRuns() throws NoSuchMethodException {
        // Arrange
        CommentPurgeService comments = mock(CommentPurgeService.class);
        CommentPurgeJob job = new CommentPurgeJob(comments);

        // Act
        job.purge();

        // Assert
        verify(comments).purgeExpired();
        Scheduled schedule = Objects.requireNonNull(
            CommentPurgeJob.class.getDeclaredMethod("purge").getAnnotation(Scheduled.class)
        );
        assertThat(schedule.fixedDelay()).isEqualTo(1);
        assertThat(schedule.timeUnit()).isEqualTo(TimeUnit.HOURS);
    }
}
