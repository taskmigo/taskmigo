package io.taskmigo.email.delivery.application.api;

/// The part of one template that belongs to the feature that asks for it.
///
/// Every method runs inside the transaction that changes the delivery. Locks are taken in the order User, then the
/// record of the feature, then the delivery.
public interface EmailHandler {
    String template();

    /// Takes the locks of the feature, before the delivery is locked.
    default void lock(EmailAttempt attempt) {}

    EmailPreparation prepare(EmailAttempt attempt);

    /// Records an outcome. Erasure cancels without this call.
    default void outcome(EmailAttempt attempt, EmailOutcome outcome) {}
}
