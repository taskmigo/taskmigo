package io.taskmigo.organization.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Represents a top-level business Organization in one Taskmigo Instance.
public record Organization(UUID id, OrganizationKey key, String name, Instant createdAt) {
    public Organization {
        Objects.requireNonNull(id);
        Objects.requireNonNull(key);
        Objects.requireNonNull(createdAt);
        name = requiredName(name, "Organization name");
    }

    static String requiredName(@Nullable String name, String field) {
        if (name == null || name.isBlank()) {
            throw OrganizationRuleViolation.invalidName(field);
        }
        return name.trim();
    }
}
