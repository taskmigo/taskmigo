package io.taskmigo.ticket.discussion.application.api;

/// Removes the content of deleted comments whose retention expired.
public interface CommentPurgeService {
    /// Purges every expired comment and returns how many. Running it again changes nothing.
    int purgeExpired();
}
