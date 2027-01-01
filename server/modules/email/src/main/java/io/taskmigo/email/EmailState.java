package io.taskmigo.email;

/// Where a delivery stands. The last five states are final and are never left.
public enum EmailState {
    QUEUED,
    SENDING,
    RETRYING,
    SENT,
    FAILED,
    UNKNOWN,
    CANCELLED,
    EXPIRED;

    /// Whether the delivery has its outcome.
    public boolean isFinal() {
        return this != QUEUED && this != SENDING && this != RETRYING;
    }
}
