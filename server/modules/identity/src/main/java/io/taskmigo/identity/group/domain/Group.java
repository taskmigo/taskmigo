package io.taskmigo.identity.group.domain;

import io.taskmigo.authorization.core.AccessScope;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Owns canonical Group identity and mutable profile invariants.
public final class Group {

    private final UUID id;
    private final AccessScope accessScope;
    private final GroupCode code;
    private GroupProfile profile;
    private boolean managed;

    private Group(UUID id, AccessScope accessScope, GroupCode code, GroupProfile profile, boolean managed) {
        this.id = Objects.requireNonNull(id);
        this.accessScope = Objects.requireNonNull(accessScope);
        this.code = Objects.requireNonNull(code);
        this.profile = Objects.requireNonNull(profile);
        this.managed = managed;
    }

    /// Creates a new Group with normalized stable identity and profile state.
    public static Group create(
        UUID id,
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description
    ) {
        return new Group(id, accessScope, GroupCode.of(code), GroupProfile.of(displayName, description), false);
    }

    /// Creates a Group that the product installs and keeps reconciled.
    public static Group install(
        UUID id,
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description
    ) {
        return new Group(id, accessScope, GroupCode.of(code), GroupProfile.of(displayName, description), true);
    }

    /// Reconstitutes persisted canonical Group state.
    public static Group restore(
        UUID id,
        AccessScope accessScope,
        String code,
        String displayName,
        @Nullable String description,
        boolean managed
    ) {
        return new Group(id, accessScope, GroupCode.of(code), GroupProfile.of(displayName, description), managed);
    }

    public UUID id() {
        return this.id;
    }

    /// Returns the access scope that owns this Group for its whole life.
    public AccessScope accessScope() {
        return this.accessScope;
    }

    public GroupCode code() {
        return this.code;
    }

    public GroupProfile profile() {
        return this.profile;
    }

    /// Returns whether the product installed this Group, which makes it read-only outside reconciliation.
    public boolean managed() {
        return this.managed;
    }

    /// Rejects a change or deletion requested by a person when the product owns this Group.
    public void requireChangeable() {
        if (this.managed) {
            throw GroupRuleViolation.managed();
        }
    }

    /// Reconciles installed profile state while preserving the stable Group code; the Group becomes managed.
    public boolean reconcileProfile(@Nullable String displayName, @Nullable String description) {
        boolean adopted = !this.managed;
        boolean changed = this.replaceProfile(displayName, description);
        this.managed = true;
        return adopted || changed;
    }

    /// Applies a profile change requested by a person while preserving the stable Group code.
    public boolean updateProfile(@Nullable String displayName, @Nullable String description) {
        this.requireChangeable();
        return this.replaceProfile(displayName, description);
    }

    private boolean replaceProfile(@Nullable String displayName, @Nullable String description) {
        GroupProfile requested = GroupProfile.of(displayName, description);
        if (this.profile.equals(requested)) {
            return false;
        }
        this.profile = requested;
        return true;
    }
}
