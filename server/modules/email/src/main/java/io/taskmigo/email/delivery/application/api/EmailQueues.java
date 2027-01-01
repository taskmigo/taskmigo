package io.taskmigo.email.delivery.application.api;

/// The queues that Web and Worker declare identically, and the messages on them.
public record EmailQueues(String work, String deadLetter, String retryPrefix) {
    public static final EmailQueues STANDARD = new EmailQueues(
        "taskmigo.email.work",
        "taskmigo.email.dead",
        "taskmigo.email.retry."
    );

    /// The queue that holds a message for one of the retry delays, counted from 1.
    public String retry(int step) {
        return this.retryPrefix + step;
    }
}
