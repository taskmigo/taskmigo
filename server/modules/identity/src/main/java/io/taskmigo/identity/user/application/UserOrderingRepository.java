package io.taskmigo.identity.user.application;

import io.taskmigo.identity.user.application.api.UserOrdering;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Persists the default orders of a User.
public interface UserOrderingRepository {
    Optional<UserOrdering> find(UUID userId);

    void change(UUID userId, @Nullable String comments, @Nullable String discussions);
}
