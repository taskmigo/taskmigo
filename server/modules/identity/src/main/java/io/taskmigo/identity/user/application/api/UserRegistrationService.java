package io.taskmigo.identity.user.application.api;

import io.taskmigo.authorization.delegation.AccessDelegation;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Registers a User together with its initial authorization and Group memberships as one application use case.
public interface UserRegistrationService {
    /// Creates the User only after all referenced Roles and Groups are valid, then assigns the requested memberships
    /// atomically. The Roles and Groups are those of the Instance, and the caller must be allowed to give them.
    UUID register(
        @Nullable String username,
        @Nullable Set<String> emails,
        @Nullable String firstName,
        @Nullable String lastName,
        @Nullable Collection<UUID> roleIds,
        @Nullable Collection<UUID> groupIds,
        AccessDelegation delegation
    );
}
