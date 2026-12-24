package io.taskmigo.audit.model;

import io.taskmigo.foundation.redaction.Redaction;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/// Describes one field-level change without ever carrying values for sensitive fields.
///
/// @param field stable field name
/// @param before previous value for a non-sensitive field
/// @param after new value for a non-sensitive field
/// @param sensitive whether values are intentionally omitted
public record AuditChange(String field, @Nullable Object before, @Nullable Object after, boolean sensitive) {
    public AuditChange {
        if (sensitive && (before != null || after != null)) {
            throw new IllegalArgumentException("Sensitive audit changes cannot contain values");
        }
    }

    /// Creates a field diff without the credentials and contact details it may contain.
    ///
    /// The change is sensitive when the field name declares such data, or when masking hides what changed. Otherwise
    /// only the matching parts of the values are masked.
    public static AuditChange visible(String field, @Nullable Object before, @Nullable Object after) {
        if (Redaction.isSensitiveName(field)) {
            return sensitive(field);
        }
        Object maskedBefore = Redaction.field(field, before);
        Object maskedAfter = Redaction.field(field, after);
        boolean hidden = Objects.equals(maskedBefore, maskedAfter) && !Objects.equals(before, after);
        return hidden ? sensitive(field) : new AuditChange(field, maskedBefore, maskedAfter, false);
    }

    /// Creates a sensitive-field marker whose values are omitted before audit persistence.
    public static AuditChange sensitive(String field) {
        return new AuditChange(field, null, null, true);
    }
}
