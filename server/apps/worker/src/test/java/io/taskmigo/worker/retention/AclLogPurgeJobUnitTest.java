package io.taskmigo.worker.retention;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import io.taskmigo.authorization.log.application.api.AclLogRetention;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.scheduling.annotation.Scheduled;

@Tag("requirement:AUTHORIZATION-FR-0014")
@Tag("feature/access")
class AclLogPurgeJobUnitTest {

    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-31T00:00:00Z"), ZoneOffset.UTC);

    /**
     * Verifies that the job deletes entries older than the configured retention, every hour.
     *
     * Given: a fixed clock and a retention of 30 days.
     * Expect: the cutoff is 30 days before now, and the schedule has a fixed delay of one hour.
     */
    @Test
    @DisplayName("deletes entries older than the retention every hour")
    void shouldDeleteOldEntriesWhenJobRuns() throws NoSuchMethodException {
        // Arrange
        AclLogRetention log = mock(AclLogRetention.class);
        AclLogPurgeJob job = new AclLogPurgeJob(log, CLOCK, Duration.ofDays(30));

        // Act
        job.purge();

        // Assert
        verify(log).deleteBefore(Instant.parse("2026-12-01T00:00:00Z"));
        Scheduled schedule = Objects.requireNonNull(
            AclLogPurgeJob.class.getDeclaredMethod("purge").getAnnotation(Scheduled.class)
        );
        assertThat(schedule.fixedDelay()).isEqualTo(1);
        assertThat(schedule.timeUnit()).isEqualTo(TimeUnit.HOURS);
    }

    /**
     * Verifies that a retention that would delete everything stops the Worker instead.
     *
     * Given: a retention of zero.
     * Expect: the job cannot be created.
     */
    @Test
    @DisplayName("rejects a retention that is not positive")
    void shouldRejectRetentionWhenNotPositive() {
        AclLogRetention log = mock(AclLogRetention.class);

        // Act + Assert
        assertThatThrownBy(() -> new AclLogPurgeJob(log, CLOCK, Duration.ZERO)).isInstanceOf(
            IllegalArgumentException.class
        );
    }
}
