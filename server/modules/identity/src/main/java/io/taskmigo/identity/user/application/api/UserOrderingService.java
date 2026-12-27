package io.taskmigo.identity.user.application.api;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines the published API for a User's default orders of comments and discussions.
public interface UserOrderingService {
    /// Comments list the newest first until the User chooses otherwise.
    String DEFAULT_COMMENT_ORDER = "desc";

    /// Discussions list the newest first until the User chooses otherwise.
    String DEFAULT_DISCUSSION_ORDER = "desc";

    /// Returns the User's stored orders, or the defaults when nothing is stored.
    UserOrdering find(UUID userId);

    /// Stores the orders that are given and keeps the others.
    ///
    /// @throws IllegalArgumentException when a value is not `asc` or `desc`
    void change(UUID userId, @Nullable String comments, @Nullable String discussions);
}
