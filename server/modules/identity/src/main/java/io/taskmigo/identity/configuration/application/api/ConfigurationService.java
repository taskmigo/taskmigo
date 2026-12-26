package io.taskmigo.identity.configuration.application.api;

import io.taskmigo.identity.configuration.ConfigurationSnapshot;
import io.taskmigo.identity.configuration.RetentionDuration;

/// Reads and updates database-backed user-manageable application configuration.
public interface ConfigurationService {
    /// Longest time a deleted comment can stay restorable.
    int MAX_COMMENT_RETENTION_DAYS = 3650;

    /// Returns the effective application configuration.
    ConfigurationSnapshot get();

    /// Replaces the User retention duration and returns the effective configuration.
    ConfigurationSnapshot updateUserRetention(RetentionDuration retention);

    /// Returns for how many days a comment that is deleted now stays restorable.
    int commentRetentionDays();

    /// Changes the retention of later deletions and records the change in the audit.
    ///
    /// @throws IllegalArgumentException when the value is not from 1 to [#MAX_COMMENT_RETENTION_DAYS]
    int updateCommentRetentionDays(int days);
}
