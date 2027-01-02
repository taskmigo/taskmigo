package io.taskmigo.email.delivery.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.email.EmailState;
import io.taskmigo.email.delivery.application.api.EmailAttempt;
import io.taskmigo.email.delivery.application.api.EmailHandler;
import io.taskmigo.email.delivery.application.api.EmailOutcome;
import io.taskmigo.email.delivery.domain.Delivery;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.api.UserService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/// Stores a change of a delivery together with everything that has to happen with it: its audit event, its next
/// publication and what its feature does with the outcome.
public final class DeliveryJournal {

    private static final String AUDIT_ENTITY = "email_delivery";
    private static final String UNKNOWN_USER = "Unknown user";

    private final DeliveryRepository deliveries;
    private final EmailPublications publications;
    private final AuditRecorder audits;
    private final UserService users;
    private final EmailMetrics metrics;
    private final Map<String, EmailHandler> handlers;

    public DeliveryJournal(
        DeliveryRepository deliveries,
        EmailPublications publications,
        AuditRecorder audits,
        UserService users,
        EmailMetrics metrics,
        List<EmailHandler> handlers
    ) {
        this.deliveries = deliveries;
        this.publications = publications;
        this.audits = audits;
        this.users = users;
        this.metrics = metrics;
        this.handlers = handlers.stream().collect(Collectors.toMap(EmailHandler::template, Function.identity()));
    }

    EmailHandler handler(String template) {
        EmailHandler handler = this.handlers.get(template);
        if (handler == null) {
            throw new IllegalStateException("No email handler for template " + template);
        }
        return handler;
    }

    EmailAttempt attempt(Delivery delivery, @Nullable Long requestedVersion, @Nullable Long currentVersion) {
        return new EmailAttempt(
            delivery.id(),
            delivery.template(),
            delivery.recipientUserId(),
            delivery.requesterId(),
            delivery.recipientAddress(),
            delivery.language(),
            delivery.createdAt(),
            requestedVersion,
            currentVersion
        );
    }

    /// Runs Worker work in the name of the User who asked for the delivery, resolved at this moment so that an erased
    /// name is not written again.
    <T> T asRequester(Delivery delivery, String job, Supplier<T> work) {
        AuditExecutor executor = AuditExecutor.worker("worker");
        AuditCause cause = AuditCause.job(job);
        UUID requester = delivery.requesterId();
        if (requester == null) {
            return AuditContexts.call(AuditContext.system("email-delivery", executor, cause), work);
        }
        String name = this.users
            .find(requester)
            .filter(user -> user.status() != UserStatus.TOMBSTONE)
            .map(UserInfo::username)
            .orElse(UNKNOWN_USER);
        return AuditContexts.call(AuditContext.user(requester, name, executor, cause), work);
    }

    void requested(Delivery delivery) {
        this.deliveries.add(delivery);
        this.audits.record(AUDIT_ENTITY, delivery.id(), AuditOperation.CREATE, () -> {
            UUID recipient = delivery.recipientUserId();
            AuditChanges changes = AuditChanges.builder()
                .add(AuditChange.visible("template", null, delivery.template()))
                .add(AuditChange.visible("category", null, delivery.category()))
                .add(AuditChange.visible("scope", null, "instance"))
                .add(AuditChange.visible("notAfter", null, delivery.notAfter()))
                .add(AuditChange.visible("state", null, delivery.state()));
            if (recipient != null) {
                changes.add(AuditChange.visible("recipientUserId", null, recipient));
            }
            return changes.build();
        });
        this.publications.publish(delivery.id(), delivery.attempt(), 0);
    }

    void attemptStarted(Delivery delivery, EmailState before) {
        this.deliveries.save(delivery);
        this.audits.record(AUDIT_ENTITY, delivery.id(), AuditOperation.UPDATE, () ->
            AuditChanges.builder()
                .add(AuditChange.visible("state", before, delivery.state()))
                .add(AuditChange.visible("attempt", null, delivery.attempt()))
                .add(AuditChange.visible("configurationVersion", null, delivery.configurationVersion()))
                .build()
        );
    }

    /// Stores an outcome: Retrying, with its publication, or a final state.
    void outcome(EmailHandler handler, Delivery delivery, EmailState before) {
        this.record(delivery, before);
        if (delivery.state() == EmailState.RETRYING) {
            // The delay to wait for is the one that follows the attempt that just failed.
            this.publications.publish(delivery.id(), delivery.attempt(), delivery.attempt() - 1);
        }
        try {
            handler.outcome(
                this.attempt(delivery, delivery.configurationVersion(), delivery.configurationVersion()),
                new EmailOutcome(delivery.id(), delivery.state(), delivery.reason(), delivery.nextAttemptAt())
            );
        } catch (RuntimeException exception) {
            this.metrics.handlerFailed(handler.template());
            throw exception;
        }
    }

    /// Stores and audits a change of state without telling the feature.
    void record(Delivery delivery, EmailState before) {
        this.deliveries.save(delivery);
        this.audits.record(AUDIT_ENTITY, delivery.id(), AuditOperation.UPDATE, () -> {
            AuditChanges changes = AuditChanges.builder()
                .add(AuditChange.visible("state", before, delivery.state()))
                .add(AuditChange.visible("attempt", null, delivery.attempt()));
            if (delivery.reason() != null) {
                changes.add(AuditChange.visible("reason", null, delivery.reason()));
            }
            if (delivery.nextAttemptAt() != null) {
                changes.add(AuditChange.visible("nextAttemptAt", null, delivery.nextAttemptAt()));
            }
            return changes.build();
        });
        if (delivery.state() == EmailState.FAILED) {
            this.metrics.failed(String.valueOf(delivery.reason()));
        } else if (delivery.state() == EmailState.UNKNOWN) {
            this.metrics.unknown();
        }
    }
}
