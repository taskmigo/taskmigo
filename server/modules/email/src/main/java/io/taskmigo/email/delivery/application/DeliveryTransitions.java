package io.taskmigo.email.delivery.application;

import io.taskmigo.email.EmailReasons;
import io.taskmigo.email.EmailState;
import io.taskmigo.email.delivery.application.api.EmailAttempt;
import io.taskmigo.email.delivery.application.api.EmailHandler;
import io.taskmigo.email.delivery.application.api.EmailPreparation;
import io.taskmigo.email.delivery.application.api.EmailSendResult;
import io.taskmigo.email.delivery.application.api.EmailTransmission;
import io.taskmigo.email.delivery.domain.Delivery;
import io.taskmigo.email.delivery.domain.RetryPolicy;
import io.taskmigo.email.secret.EncryptedSecret;
import io.taskmigo.email.secret.SecretKeyRing;
import io.taskmigo.email.server.application.MailServerRepository;
import io.taskmigo.email.server.domain.EmailAddresses;
import io.taskmigo.email.server.domain.MailServer;
import io.taskmigo.email.server.domain.StoredMailServer;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// The transactions of the Worker: each method changes at most one delivery and commits on its own.
@Transactional
public class DeliveryTransitions {

    static final String MAIL_JOB = "email-delivery";
    static final String SWEEP_JOB = "email-sweep";

    private final DeliveryRepository deliveries;
    private final DeliveryJournal journal;
    private final EmailPublications publications;
    private final MailServerRepository servers;
    private final SecretKeyRing keys;
    private final RetryPolicy policy;
    private final Duration sendDeadline;
    private final EmailMetrics metrics;
    private final Clock clock;

    public DeliveryTransitions(
        DeliveryRepository deliveries,
        DeliveryJournal journal,
        EmailPublications publications,
        MailServerRepository servers,
        SecretKeyRing keys,
        RetryPolicy policy,
        Duration sendDeadline,
        EmailMetrics metrics,
        Clock clock
    ) {
        this.deliveries = deliveries;
        this.journal = journal;
        this.publications = publications;
        this.servers = servers;
        this.keys = keys;
        this.policy = policy;
        this.sendDeadline = sendDeadline;
        this.metrics = metrics;
        this.clock = clock;
    }

    public Optional<EmailTransmission> claim(UUID id, int attempt) {
        return this.withLocked(id, MAIL_JOB, (handler, delivery) -> this.claim(handler, delivery, attempt));
    }

    private Optional<EmailTransmission> claim(EmailHandler handler, Delivery delivery, int attempt) {
        Instant now = this.clock.instant();
        EmailState before = delivery.state();
        switch (delivery.claim(attempt, now)) {
            case DROP -> {
                return Optional.empty();
            }
            case EXPIRE -> {
                delivery.expire(now);
                return this.end(handler, delivery, before);
            }
            case FAIL_TOO_LATE -> {
                delivery.fail(String.valueOf(delivery.reason()), now);
                return this.end(handler, delivery, before);
            }
            case PROCEED -> {
            }
        }
        StoredMailServer stored = this.servers.find();
        MailServer server = stored.server();
        if (server == null) {
            delivery.fail(EmailReasons.NOT_CONFIGURED, now);
            return this.end(handler, delivery, before);
        }
        EncryptedSecret secret = stored.password();
        if (secret != null && !this.keys.has(secret.keyId())) {
            delivery.retry(EmailReasons.KEY_UNAVAILABLE, this.policy, now);
            return this.end(handler, delivery, before);
        }
        Long requestedVersion = delivery.configurationVersion();
        delivery.startSending(stored.version(), now);
        EmailPreparation preparation = this.prepare(
            handler,
            this.journal.attempt(delivery, requestedVersion, stored.version())
        );
        return switch (preparation) {
            case EmailPreparation.Refused refused -> {
                delivery.cancel(refused.reason(), now);
                yield this.end(handler, delivery, before);
            }
            case EmailPreparation.Ready ready -> this.transmission(handler, delivery, before, server, secret, ready);
        };
    }

    public void complete(UUID id, int attempt, EmailSendResult result) {
        this.withLocked(id, MAIL_JOB, (handler, delivery) -> {
            if (delivery.state() != EmailState.SENDING || delivery.attempt() != attempt) {
                return Optional.empty();
            }
            Instant now = this.clock.instant();
            switch (result) {
                case EmailSendResult.Accepted _ -> delivery.sent(now);
                case EmailSendResult.Temporary temporary -> delivery.retry(temporary.reason(), this.policy, now);
                case EmailSendResult.Permanent permanent -> delivery.fail(permanent.reason(), now);
                case EmailSendResult.Interrupted _ -> delivery.unknown(now);
            }
            this.journal.outcome(handler, delivery, EmailState.SENDING);
            return Optional.empty();
        });
    }

    /// @return whether this delivery waits for the message that the broker gave up on
    public boolean markDeadLettered(UUID id, int attempt) {
        Optional<Delivery> found = this.deliveries.findForUpdate(id);
        if (found.isEmpty()) {
            return false;
        }
        Delivery delivery = found.get();
        if (
            (delivery.state() != EmailState.QUEUED && delivery.state() != EmailState.RETRYING) ||
            delivery.attempt() != attempt
        ) {
            return false;
        }
        delivery.markDeadLettered();
        this.deliveries.save(delivery);
        return true;
    }

    public void failDeadLettered(UUID id) {
        this.withLocked(id, MAIL_JOB, (handler, delivery) -> {
            if (delivery.deadLettered() && !delivery.state().isFinal()) {
                EmailState before = delivery.state();
                delivery.fail(EmailReasons.PROCESSING_ERROR, this.clock.instant());
                this.journal.outcome(handler, delivery, before);
            }
            return Optional.empty();
        });
    }

    public void published(UUID id, int attempt) {
        this.deliveries.findForUpdate(id).ifPresent(delivery -> {
            delivery.published(attempt);
            this.deliveries.save(delivery);
        });
    }

    @Transactional(readOnly = true)
    public List<UUID> sweepCandidates(int limit) {
        Instant now = this.clock.instant();
        return this.deliveries.findSweepCandidates(
            now,
            now.minus(this.sendDeadline).minus(Duration.ofMinutes(1)),
            now.minus(Duration.ofMinutes(5)),
            limit
        );
    }

    @Transactional(readOnly = true)
    public Duration oldestUnfinishedAge() {
        Instant now = this.clock.instant();
        return this.deliveries
            .oldestUnfinished()
            .map(since -> Duration.between(since, now))
            .orElse(Duration.ZERO);
    }

    public void sweep(UUID id) {
        this.withLocked(id, SWEEP_JOB, (handler, delivery) -> {
            this.sweep(handler, delivery);
            return Optional.empty();
        });
    }

    private void sweep(EmailHandler handler, Delivery delivery) {
        Instant now = this.clock.instant();
        EmailState before = delivery.state();
        if (before.isFinal()) {
            return;
        }
        if (before == EmailState.SENDING) {
            Instant since = delivery.sendingAt();
            if (since != null && since.isBefore(now.minus(this.sendDeadline).minus(Duration.ofMinutes(1)))) {
                delivery.unknown(now);
                this.journal.outcome(handler, delivery, before);
            }
            return;
        }
        if (now.isAfter(delivery.notAfter())) {
            if (before == EmailState.QUEUED) {
                delivery.expire(now);
            } else {
                delivery.fail(String.valueOf(delivery.reason()), now);
            }
        } else if (delivery.deadLettered()) {
            delivery.fail(EmailReasons.PROCESSING_ERROR, now);
        } else if (delivery.isRepublishDue(now) && this.publications.available()) {
            delivery.republish(now);
            this.deliveries.save(delivery);
            this.publications.publish(delivery.id(), delivery.attempt(), 0);
            return;
        } else {
            return;
        }
        this.journal.outcome(handler, delivery, before);
    }

    /// Records, apart from the work that failed, when the sweeper tries the delivery again.
    public void backOffSweep(UUID id) {
        this.deliveries.findForUpdate(id).ifPresent(delivery -> {
            delivery.backOffSweep(this.clock.instant());
            this.deliveries.save(delivery);
        });
    }

    private void lock(EmailHandler handler, Delivery delivery) {
        try {
            handler.lock(this.journal.attempt(delivery, null, null));
        } catch (RuntimeException exception) {
            this.metrics.handlerFailed(handler.template());
            throw exception;
        }
    }

    private EmailPreparation prepare(EmailHandler handler, EmailAttempt attempt) {
        try {
            return handler.prepare(attempt);
        } catch (RuntimeException exception) {
            this.metrics.handlerFailed(handler.template());
            throw exception;
        }
    }

    private Optional<EmailTransmission> transmission(
        EmailHandler handler,
        Delivery delivery,
        EmailState before,
        MailServer server,
        @Nullable EncryptedSecret secret,
        EmailPreparation.Ready ready
    ) {
        Instant now = this.clock.instant();
        Optional<String> recipient = EmailAddresses.normalize(ready.recipient());
        if (recipient.isEmpty()) {
            delivery.fail(EmailReasons.INVALID_RECIPIENT, now);
            return this.end(handler, delivery, before);
        }
        String password = null;
        if (secret != null) {
            Optional<String> readable = this.keys.decrypt(secret, server.passwordContext());
            if (readable.isEmpty()) {
                delivery.fail(EmailReasons.SECRET_UNREADABLE, now);
                return this.end(handler, delivery, before);
            }
            password = readable.get();
        }
        this.journal.attemptStarted(delivery, before);
        return Optional.of(
            new EmailTransmission(
                delivery.id(),
                delivery.attempt(),
                server.host(),
                server.port(),
                server.transport(),
                server.senderName(),
                server.senderAddress(),
                server.replyTo(),
                server.username(),
                password,
                recipient.get(),
                ready.subject(),
                ready.text()
            )
        );
    }

    private Optional<EmailTransmission> end(EmailHandler handler, Delivery delivery, EmailState before) {
        this.journal.outcome(handler, delivery, before);
        return Optional.empty();
    }

    /// Locks what the feature needs, then the delivery, and runs the change in the name of the requester.
    private <T> Optional<T> withLocked(UUID id, String job, Change<T> change) {
        Optional<Delivery> seen = this.deliveries.find(id);
        if (seen.isEmpty()) {
            return Optional.empty();
        }
        EmailHandler handler = this.journal.handler(seen.get().template());
        this.lock(handler, seen.get());
        return this.deliveries
            .findForUpdate(id)
            .flatMap(delivery -> this.journal.asRequester(delivery, job, () -> change.apply(handler, delivery)));
    }

    @FunctionalInterface
    private interface Change<T> {
        Optional<T> apply(EmailHandler handler, Delivery delivery);
    }
}
