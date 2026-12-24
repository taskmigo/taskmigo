package io.taskmigo.identity.user.domain;

import org.jspecify.annotations.Nullable;

/// Represents Identity-owned persisted credential state. A revision fences authentication issued before replacement.
/// Managed input remains initial-only; only an explicit runtime replacement rotates an initialized credential.
public record UserCredential(@Nullable String passwordHash, boolean changeRequired, long revision) {
    public UserCredential {
        if (revision < 0 || (passwordHash == null && (changeRequired || revision != 0))) {
            throw new IllegalArgumentException("Invalid credential state");
        }
    }

    /// Returns an empty credential for a runtime-created User.
    public static UserCredential empty() {
        return initial(null);
    }

    /// Returns an initially supplied credential without reinterpreting its encoding.
    public static UserCredential initial(@Nullable String passwordHash) {
        return new UserCredential(passwordHash, false, 0);
    }

    /// Returns whether a password hash has already been initialized.
    public boolean initialized() {
        return this.passwordHash != null;
    }

    /// Initializes a missing credential from non-blank managed input and otherwise preserves the current credential.
    public UserCredential initializeIfMissing(@Nullable String initialPasswordHash) {
        if (this.initialized() || initialPasswordHash == null || initialPasswordHash.isBlank()) {
            return this;
        }
        return initial(initialPasswordHash);
    }

    /// Rotates the revision even when the requested mode is unchanged, so old grants cannot be reused.
    UserCredential replace(String passwordHash, boolean changeRequired) {
        if (passwordHash.isBlank()) {
            throw new IllegalArgumentException("Password hash is required");
        }
        return new UserCredential(passwordHash, changeRequired, Math.incrementExact(this.revision));
    }

    @Override
    public String toString() {
        return (
            "UserCredential[initialized=" +
            this.initialized() +
            ", changeRequired=" +
            this.changeRequired +
            ", revision=" +
            this.revision +
            "]"
        );
    }
}
