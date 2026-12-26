package io.taskmigo.organization.domain;

import com.google.re2j.Pattern;
import java.util.Locale;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/// Represents a canonical machine-readable Organization identity.
public record OrganizationKey(String value) {
    private static final Pattern FORMAT = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+)*");

    public OrganizationKey {
        Objects.requireNonNull(value);
        if (value.length() > 100 || !FORMAT.matcher(value).matches()) {
            throw OrganizationRuleViolation.invalidKey("organization key");
        }
    }

    /// Trims and lowercases a key, rejecting values outside the canonical format.
    public static OrganizationKey of(@Nullable String value) {
        if (value == null || value.isBlank()) {
            throw OrganizationRuleViolation.required("organization key");
        }
        String normalized = value.trim().toLowerCase(Locale.ROOT);
        if (normalized.length() > 100 || !FORMAT.matcher(normalized).matches()) {
            throw OrganizationRuleViolation.invalidKey("organization key");
        }
        return new OrganizationKey(normalized);
    }
}
