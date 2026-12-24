package io.taskmigo.identity.user;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Exposes persisted user identity and credential state to authentication adapters.
public record AuthenticationInfo(
    UUID id,
    String username,
    String displayName,
    boolean active,
    @Nullable String passwordHash,
    boolean passwordChangeRequired,
    long credentialRevision
) {
    public AuthenticationInfo(
        UUID id,
        String username,
        String displayName,
        boolean active,
        @Nullable String passwordHash
    ) {
        this(id, username, displayName, active, passwordHash, false, 0);
    }

    /// Normal access is valid only against the current credential revision and outside a forced-change flow.
    public boolean permitsNormalAuthentication(long revision) {
        return this.active && !this.passwordChangeRequired && this.credentialRevision == revision;
    }

    @Override
    public String toString() {
        return (
            "AuthenticationInfo[id=" +
            this.id +
            ", active=" +
            this.active +
            ", credentialRevision=" +
            this.credentialRevision +
            "]"
        );
    }
}
