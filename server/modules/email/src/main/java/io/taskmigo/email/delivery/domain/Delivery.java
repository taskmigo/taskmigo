package io.taskmigo.email.delivery.domain;

import io.taskmigo.email.EmailCategory;
import io.taskmigo.email.EmailReasons;
import io.taskmigo.email.EmailState;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// One email for one recipient, and the rules of its life. Nothing leaves a final state.
///
/// `attempt` is the number of the attempt that is waiting or running. A message of the queue carries that number, so a
/// late or repeated message finds another number and does nothing.
public final class Delivery {

    /// A message may arrive this much before its retry time, because the broker and the database keep different clocks.
    public static final Duration CLOCK_TOLERANCE = Duration.ofSeconds(5);
    private static final Duration OVERDUE = Duration.ofMinutes(5);
    private static final List<Duration> REPUBLISH_INTERVALS = List.of(
        Duration.ofMinutes(15),
        Duration.ofMinutes(30),
        Duration.ofMinutes(60)
    );

    /// What a claim finds.
    public enum Claim {
        /// The message is stale: acknowledge it and change nothing.
        DROP,
        EXPIRE,
        FAIL_TOO_LATE,
        PROCEED,
    }

    private final UUID id;
    private final String template;
    private final EmailCategory category;
    private final @Nullable UUID recipientUserId;
    private @Nullable String recipientAddress;
    private final @Nullable UUID requesterId;
    private final String language;
    private final Instant notAfter;
    private final Instant createdAt;
    private EmailState state;
    private @Nullable String reason;
    private int attempt;
    private @Nullable Instant nextAttemptAt;
    private @Nullable Long configurationVersion;
    private @Nullable Instant sendingAt;
    private @Nullable Instant finishedAt;
    private boolean deadLettered;
    private boolean publicationPending;
    private int republishCount;
    private @Nullable Instant republishAfter;
    private int sweepFailures;
    private @Nullable Instant sweepAfter;

    private Delivery(Snapshot stored) {
        this.id = stored.id();
        this.template = stored.template();
        this.category = stored.category();
        this.recipientUserId = stored.recipientUserId();
        this.recipientAddress = stored.recipientAddress();
        this.requesterId = stored.requesterId();
        this.language = stored.language();
        this.notAfter = stored.notAfter();
        this.createdAt = stored.createdAt();
        this.state = stored.state();
        this.reason = stored.reason();
        this.attempt = stored.attempt();
        this.nextAttemptAt = stored.nextAttemptAt();
        this.configurationVersion = stored.configurationVersion();
        this.sendingAt = stored.sendingAt();
        this.finishedAt = stored.finishedAt();
        this.deadLettered = stored.deadLettered();
        this.publicationPending = stored.publicationPending();
        this.republishCount = stored.republishCount();
        this.republishAfter = stored.republishAfter();
        this.sweepFailures = stored.sweepFailures();
        this.sweepAfter = stored.sweepAfter();
    }

    /// Creates a delivery that waits for its first attempt and for its publication.
    public static Delivery request(
        UUID id,
        String template,
        EmailCategory category,
        @Nullable UUID recipientUserId,
        @Nullable String recipientAddress,
        @Nullable UUID requesterId,
        String language,
        Instant notAfter,
        @Nullable Long configurationVersion,
        Instant now
    ) {
        return new Delivery(
            new Snapshot(
                id,
                template,
                category,
                recipientUserId,
                recipientAddress,
                requesterId,
                language,
                notAfter,
                now,
                EmailState.QUEUED,
                null,
                1,
                null,
                configurationVersion,
                null,
                null,
                false,
                true,
                0,
                null,
                0,
                null
            )
        );
    }

    public static Delivery restore(Snapshot stored) {
        return new Delivery(stored);
    }

    public Snapshot snapshot() {
        return new Snapshot(
            this.id,
            this.template,
            this.category,
            this.recipientUserId,
            this.recipientAddress,
            this.requesterId,
            this.language,
            this.notAfter,
            this.createdAt,
            this.state,
            this.reason,
            this.attempt,
            this.nextAttemptAt,
            this.configurationVersion,
            this.sendingAt,
            this.finishedAt,
            this.deadLettered,
            this.publicationPending,
            this.republishCount,
            this.republishAfter,
            this.sweepFailures,
            this.sweepAfter
        );
    }

    /// Decides what a queue message for the given attempt may do now.
    public Claim claim(int messageAttempt, Instant now) {
        if ((this.state != EmailState.QUEUED && this.state != EmailState.RETRYING) || this.attempt != messageAttempt) {
            return Claim.DROP;
        }
        Instant due = this.nextAttemptAt;
        if (due != null && now.isBefore(due.minus(CLOCK_TOLERANCE))) {
            return Claim.DROP;
        }
        if (now.isAfter(this.notAfter)) {
            return this.state == EmailState.QUEUED ? Claim.EXPIRE : Claim.FAIL_TOO_LATE;
        }
        return Claim.PROCEED;
    }

    public void startSending(long version, Instant now) {
        this.requireState(EmailState.QUEUED, EmailState.RETRYING);
        this.state = EmailState.SENDING;
        this.configurationVersion = version;
        this.sendingAt = now;
        this.nextAttemptAt = null;
        this.clearPublication();
    }

    /// Plans the next attempt, or fails the delivery when no attempt is left or the next one would be too late.
    ///
    /// @return whether another attempt was planned
    public boolean retry(String why, RetryPolicy policy, Instant now) {
        this.requireOpen();
        if (this.attempt < policy.maxAttempts()) {
            Instant next = now.plus(policy.delayAfter(this.attempt));
            if (!next.isAfter(this.notAfter)) {
                this.state = EmailState.RETRYING;
                this.reason = why;
                this.nextAttemptAt = next;
                this.sendingAt = null;
                this.attempt++;
                this.clearPublication();
                this.publicationPending = true;
                return true;
            }
        }
        this.finish(EmailState.FAILED, why, now);
        return false;
    }

    public void sent(Instant now) {
        this.requireState(EmailState.SENDING);
        this.finish(EmailState.SENT, null, now);
    }

    public void unknown(Instant now) {
        this.requireState(EmailState.SENDING);
        this.finish(EmailState.UNKNOWN, EmailReasons.SEND_INTERRUPTED, now);
    }

    public void fail(String why, Instant now) {
        this.requireOpen();
        this.finish(EmailState.FAILED, why, now);
    }

    public void cancel(String why, Instant now) {
        this.requireOpen();
        this.finish(EmailState.CANCELLED, why, now);
    }

    public void expire(Instant now) {
        this.requireState(EmailState.QUEUED);
        this.finish(EmailState.EXPIRED, null, now);
    }

    public void markDeadLettered() {
        this.requireState(EmailState.QUEUED, EmailState.RETRYING);
        this.deadLettered = true;
        this.publicationPending = false;
    }

    /// Whether the message of this attempt has to be published again because it seems lost.
    public boolean isRepublishDue(Instant now) {
        if (this.deadLettered || this.publicationPending) {
            return false;
        }
        Instant waitingSince = switch (this.state) {
            case QUEUED -> this.createdAt;
            case RETRYING -> this.nextAttemptAt;
            default -> null;
        };
        if (waitingSince == null || now.isBefore(waitingSince.plus(OVERDUE))) {
            return false;
        }
        Instant after = this.republishAfter;
        return after == null || !now.isBefore(after);
    }

    public void republish(Instant now) {
        this.requireState(EmailState.QUEUED, EmailState.RETRYING);
        this.publicationPending = true;
        int index = Math.min(this.republishCount, REPUBLISH_INTERVALS.size() - 1);
        this.republishAfter = now.plus(REPUBLISH_INTERVALS.get(index));
        this.republishCount++;
    }

    /// The broker confirmed the message of the given attempt.
    public void published(int publishedAttempt) {
        if (!this.state.isFinal() && this.attempt == publishedAttempt) {
            this.publicationPending = false;
        }
    }

    /// Delays the next try of the sweeper after a handler failed, from one minute up to one hour.
    public void backOffSweep(Instant now) {
        this.sweepFailures++;
        long minutes = Math.min(60, 1L << Math.min(this.sweepFailures - 1, 6));
        this.sweepAfter = now.plus(Duration.ofMinutes(minutes));
    }

    public void eraseAddress() {
        this.recipientAddress = null;
    }

    private void finish(EmailState outcome, @Nullable String why, Instant now) {
        this.state = outcome;
        this.reason = why;
        this.finishedAt = now;
        this.nextAttemptAt = null;
        this.sendingAt = null;
        this.publicationPending = false;
    }

    private void clearPublication() {
        this.publicationPending = false;
        this.deadLettered = false;
        this.republishCount = 0;
        this.republishAfter = null;
        this.sweepFailures = 0;
        this.sweepAfter = null;
    }

    private void requireOpen() {
        if (this.state.isFinal()) {
            throw new IllegalStateException("A final delivery does not change");
        }
    }

    private void requireState(EmailState... allowed) {
        for (EmailState candidate : allowed) {
            if (this.state == candidate) {
                return;
            }
        }
        throw new IllegalStateException("Delivery cannot change from " + this.state);
    }

    public UUID id() {
        return this.id;
    }

    public String template() {
        return this.template;
    }

    public EmailCategory category() {
        return this.category;
    }

    public @Nullable UUID recipientUserId() {
        return this.recipientUserId;
    }

    public @Nullable String recipientAddress() {
        return this.recipientAddress;
    }

    public @Nullable UUID requesterId() {
        return this.requesterId;
    }

    public String language() {
        return this.language;
    }

    public Instant notAfter() {
        return this.notAfter;
    }

    public Instant createdAt() {
        return this.createdAt;
    }

    public EmailState state() {
        return this.state;
    }

    public @Nullable String reason() {
        return this.reason;
    }

    public int attempt() {
        return this.attempt;
    }

    public @Nullable Instant nextAttemptAt() {
        return this.nextAttemptAt;
    }

    public @Nullable Long configurationVersion() {
        return this.configurationVersion;
    }

    public @Nullable Instant sendingAt() {
        return this.sendingAt;
    }

    public boolean deadLettered() {
        return this.deadLettered;
    }

    public @Nullable Instant sweepAfter() {
        return this.sweepAfter;
    }

    /// Everything a delivery stores.
    public record Snapshot(
        UUID id,
        String template,
        EmailCategory category,
        @Nullable UUID recipientUserId,
        @Nullable String recipientAddress,
        @Nullable UUID requesterId,
        String language,
        Instant notAfter,
        Instant createdAt,
        EmailState state,
        @Nullable String reason,
        int attempt,
        @Nullable Instant nextAttemptAt,
        @Nullable Long configurationVersion,
        @Nullable Instant sendingAt,
        @Nullable Instant finishedAt,
        boolean deadLettered,
        boolean publicationPending,
        int republishCount,
        @Nullable Instant republishAfter,
        int sweepFailures,
        @Nullable Instant sweepAfter
    ) {}
}
