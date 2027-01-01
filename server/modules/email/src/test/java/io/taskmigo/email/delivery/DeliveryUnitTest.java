package io.taskmigo.email.delivery;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.email.EmailCategory;
import io.taskmigo.email.EmailState;
import io.taskmigo.email.delivery.domain.Delivery;
import io.taskmigo.email.delivery.domain.RetryPolicy;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.NullMarked;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/email")
@NullMarked
class DeliveryUnitTest {

    private static final Instant NOW = Instant.parse("2027-01-01T00:00:00Z");

    /**
     * Verifies the waits between attempts and the last attempt.
     *
     * Given: a delivery whose every attempt fails temporarily.
     * Expect: retries wait 1, 5 and 30 minutes and 2 hours, and the fifth failure is final with its reason.
     */
    @Test
    @Tag("requirement:EMAIL-BR-0003")
    @DisplayName("retries four times and then fails with the last reason")
    void shouldFailWithLastReasonWhenEveryAttemptFails() {
        // Arrange
        Delivery delivery = requested(Duration.ofHours(24));
        Instant now = NOW;
        List<Duration> waits = new ArrayList<>();

        // Act
        for (int attempt = 1; attempt <= 5; attempt++) {
            assertThat(delivery.claim(attempt, now)).isEqualTo(Delivery.Claim.PROCEED);
            delivery.startSending(1, now);
            if (delivery.retry("connection_failed", RetryPolicy.STANDARD, now)) {
                Instant next = Objects.requireNonNull(delivery.nextAttemptAt());
                waits.add(Duration.between(now, next));
                now = next;
            }
        }

        // Assert
        assertThat(waits).containsExactly(
            Duration.ofMinutes(1),
            Duration.ofMinutes(5),
            Duration.ofMinutes(30),
            Duration.ofHours(2)
        );
        assertThat(delivery.state()).isEqualTo(EmailState.FAILED);
        assertThat(delivery.reason()).isEqualTo("connection_failed");
        assertThat(delivery.attempt()).isEqualTo(5);
    }

    /**
     * Verifies that a retry that would start too late is not planned.
     *
     * Given: a delivery that must be sent within 30 seconds.
     * Expect: a temporary failure ends it Failed at once.
     */
    @Test
    @Tag("requirement:EMAIL-BR-0004")
    @DisplayName("fails at once when the next attempt would be too late")
    void shouldFailAtOnceWhenNextAttemptIsAfterTheDeadline() {
        // Arrange
        Delivery delivery = requested(Duration.ofSeconds(30));
        delivery.startSending(1, NOW);

        // Act
        boolean planned = delivery.retry("connection_failed", RetryPolicy.STANDARD, NOW);

        // Assert
        assertThat(planned).isFalse();
        assertThat(delivery.state()).isEqualTo(EmailState.FAILED);
    }

    /**
     * Verifies what a claim finds for messages that are stale or too late.
     *
     * Given: a delivery that is Retrying with its second attempt due in one minute.
     * Expect: another attempt number and an early message are dropped, a message within the clock tolerance proceeds,
     * and after the deadline the delivery fails.
     */
    @Test
    @Tag("requirement:EMAIL-BR-0004")
    @DisplayName("drops stale and early messages and fails late ones")
    void shouldDropStaleAndEarlyMessagesWhenClaiming() {
        // Arrange
        Delivery delivery = requested(Duration.ofHours(1));
        delivery.startSending(1, NOW);
        delivery.retry("connection_failed", RetryPolicy.STANDARD, NOW);

        // Act + Assert
        assertThat(delivery.claim(1, NOW.plusSeconds(60))).isEqualTo(Delivery.Claim.DROP);
        assertThat(delivery.claim(2, NOW.plusSeconds(54))).isEqualTo(Delivery.Claim.DROP);
        assertThat(delivery.claim(2, NOW.plusSeconds(55))).isEqualTo(Delivery.Claim.PROCEED);
        assertThat(delivery.claim(2, NOW.plus(Duration.ofHours(1)).plusSeconds(1))).isEqualTo(
            Delivery.Claim.FAIL_TOO_LATE
        );
    }

    /**
     * Verifies that a message that was never attempted expires, and that a final state is never left.
     *
     * Given: a delivery whose deadline passed before any attempt.
     * Expect: the claim says expire, and an expired delivery refuses every change and drops every message.
     */
    @Test
    @Tag("requirement:EMAIL-BR-0002")
    @DisplayName("expires an unattempted delivery and keeps it final")
    void shouldStayFinalWhenDeliveryExpired() {
        // Arrange
        Delivery delivery = requested(Duration.ofMinutes(1));
        Instant late = NOW.plus(Duration.ofMinutes(2));
        assertThat(delivery.claim(1, late)).isEqualTo(Delivery.Claim.EXPIRE);

        // Act
        delivery.expire(late);

        // Assert
        assertThat(delivery.claim(1, late)).isEqualTo(Delivery.Claim.DROP);
        assertThatThrownBy(() -> delivery.cancel("superseded", late)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> delivery.startSending(1, late)).isInstanceOf(IllegalStateException.class);
    }

    /**
     * Verifies when a message that seems lost is published again.
     *
     * Given: a queued delivery whose publication was confirmed.
     * Expect: it is published again after 5 minutes, then at intervals of 15, 30 and 60 minutes.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("publishes a lost message again at growing intervals")
    void shouldRepublishAtGrowingIntervalsWhenMessageIsLost() {
        // Arrange
        Delivery delivery = requested(Duration.ofHours(24));
        delivery.published(1);
        Instant first = NOW.plus(Duration.ofMinutes(5));

        // Act + Assert
        assertThat(delivery.isRepublishDue(first.minusSeconds(1))).isFalse();
        Instant now = first;
        for (Duration interval : List.of(
            Duration.ofMinutes(15),
            Duration.ofMinutes(30),
            Duration.ofMinutes(60),
            Duration.ofMinutes(60)
        )) {
            assertThat(delivery.isRepublishDue(now)).isTrue();
            delivery.republish(now);
            assertThat(delivery.isRepublishDue(now.plus(interval)))
                .as("publication still pending")
                .isFalse();
            delivery.published(1);
            assertThat(delivery.isRepublishDue(now.plus(interval).minusSeconds(1))).isFalse();
            now = now.plus(interval);
        }
    }

    private static Delivery requested(Duration validFor) {
        return Delivery.request(
            UUID.randomUUID(),
            "email.test",
            EmailCategory.OPERATIONAL,
            null,
            "operator@example.com",
            UUID.randomUUID(),
            "en",
            NOW.plus(validFor),
            1L,
            NOW
        );
    }
}
