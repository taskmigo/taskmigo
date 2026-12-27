package io.taskmigo.authorization.role.domain;

import io.taskmigo.authorization.core.AccessScope;
import java.util.Collection;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Owns canonical Role identity, mutable profile state, and direct Statement assignment.
public final class Role {

    private final UUID id;
    private final AccessScope accessScope;
    private final RoleCode code;
    private RoleProfile profile;
    private Set<UUID> statementIds;
    private boolean managed;

    private Role(
        UUID id,
        AccessScope accessScope,
        RoleCode code,
        RoleProfile profile,
        Collection<UUID> statementIds,
        boolean managed
    ) {
        this.id = Objects.requireNonNull(id);
        this.accessScope = Objects.requireNonNull(accessScope);
        this.code = Objects.requireNonNull(code);
        this.profile = Objects.requireNonNull(profile);
        this.statementIds = Set.copyOf(statementIds);
        this.managed = managed;
    }

    /// Creates a new Role with canonical stable identity, profile, and direct Statement assignments.
    public static Role create(
        UUID id,
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        Collection<UUID> statementIds
    ) {
        return new Role(
            id,
            accessScope,
            RoleCode.of(code),
            RoleProfile.of(displayName, description),
            statementIds,
            false
        );
    }

    /// Creates a Role that the product installs and keeps reconciled.
    public static Role install(
        UUID id,
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        Collection<UUID> statementIds
    ) {
        return new Role(
            id,
            accessScope,
            RoleCode.of(code),
            RoleProfile.of(displayName, description),
            statementIds,
            true
        );
    }

    /// Reconstitutes canonical persisted Role state.
    public static Role restore(
        UUID id,
        AccessScope accessScope,
        String code,
        String displayName,
        @Nullable String description,
        Collection<UUID> statementIds,
        boolean managed
    ) {
        return new Role(
            id,
            accessScope,
            RoleCode.of(code),
            RoleProfile.of(displayName, description),
            statementIds,
            managed
        );
    }

    public UUID id() {
        return this.id;
    }

    /// Returns the access scope that owns this Role for its whole life.
    public AccessScope accessScope() {
        return this.accessScope;
    }

    public RoleCode code() {
        return this.code;
    }

    public RoleProfile profile() {
        return this.profile;
    }

    public Set<UUID> statementIds() {
        return this.statementIds;
    }

    /// Returns whether the product installed this Role, which makes it read-only outside reconciliation.
    public boolean managed() {
        return this.managed;
    }

    /// Rejects a change or deletion requested by a person when the product owns this Role.
    public void requireChangeable() {
        if (this.managed) {
            throw RoleRuleViolation.managed();
        }
    }

    /// Applies a change requested by a person while preserving the stable Role code.
    public boolean update(@Nullable String displayName, @Nullable String description, Collection<UUID> statementIds) {
        this.requireChangeable();
        return this.replace(displayName, description, statementIds);
    }

    /// Reconciles installed state while preserving the stable Role code; the Role becomes managed.
    public boolean reconcile(
        @Nullable String displayName,
        @Nullable String description,
        Collection<UUID> statementIds
    ) {
        boolean adopted = !this.managed;
        boolean changed = this.replace(displayName, description, statementIds);
        this.managed = true;
        return adopted || changed;
    }

    private boolean replace(@Nullable String displayName, @Nullable String description, Collection<UUID> statementIds) {
        RoleProfile requestedProfile = RoleProfile.of(displayName, description);
        Set<UUID> requestedStatements = Set.copyOf(statementIds);
        boolean changed = !this.profile.equals(requestedProfile) || !this.statementIds.equals(requestedStatements);
        if (changed) {
            this.profile = requestedProfile;
            this.statementIds = requestedStatements;
        }
        return changed;
    }

    /// Replaces direct Statement assignment, as requested by a person, using set semantics.
    public boolean replaceStatements(Collection<UUID> statementIds) {
        // #690: The Statements are what an installed Role allows, so they are as fixed as its name.
        this.requireChangeable();
        Set<UUID> requested = Set.copyOf(statementIds);
        if (this.statementIds.equals(requested)) {
            return false;
        }
        this.statementIds = requested;
        return true;
    }
}
