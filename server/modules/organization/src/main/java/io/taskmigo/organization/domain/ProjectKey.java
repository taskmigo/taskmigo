package io.taskmigo.organization.domain;

import com.google.re2j.Pattern;
import java.util.Locale;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/// Represents a canonical machine-readable Project identity local to an Organization.
public record ProjectKey(String value) {
    private static final Pattern FORMAT = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+)*");

    public ProjectKey {
        Objects.requireNonNull(value);
        if (value.length() > 100 || !FORMAT.matcher(value).matches()) {
            throw OrganizationRuleViolation.invalidKey("project key");
        }
    }

    /// Trims and lowercases a key, rejecting values outside the canonical format.
    public static ProjectKey of(@Nullable String value) {
        if (value == null || value.isBlank()) {
            throw OrganizationRuleViolation.required("project key");
        }
        String normalized = value.trim().toLowerCase(Locale.ROOT);
        if (normalized.length() > 100 || !FORMAT.matcher(normalized).matches()) {
            throw OrganizationRuleViolation.invalidKey("project key");
        }
        return new ProjectKey(normalized);
    }
}
