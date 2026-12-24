package io.taskmigo.query;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/// Describes one logical field exposed by an operation-scoped query schema.
///
/// @param membership whether the field holds selected options, so containment tests exact membership, not a substring
public record QueryFieldDescriptor(
    QueryPath path,
    TypeDescriptor type,
    boolean nullable,
    Set<QueryOperator> operators,
    boolean sortable,
    String sourceIdentity,
    boolean membership
) {
    public QueryFieldDescriptor {
        Objects.requireNonNull(path);
        Objects.requireNonNull(type);
        operators = Set.copyOf(Objects.requireNonNull(operators));
        Objects.requireNonNull(sourceIdentity);
        if (sourceIdentity.isBlank()) {
            throw new IllegalArgumentException("Query field source identity must not be blank");
        }
    }

    /// Creates a descriptor whose containment operator, when supported, tests for a substring.
    public QueryFieldDescriptor(
        QueryPath path,
        TypeDescriptor type,
        boolean nullable,
        Set<QueryOperator> operators,
        boolean sortable,
        String sourceIdentity
    ) {
        this(path, type, nullable, operators, sortable, sourceIdentity, false);
    }

    /// Creates a descriptor whose persistence source identity is its logical path.
    public QueryFieldDescriptor(
        QueryPath path,
        TypeDescriptor type,
        boolean nullable,
        Set<QueryOperator> operators,
        boolean sortable
    ) {
        this(path, type, nullable, operators, sortable, path.text());
    }

    /// Creates a filter-only field descriptor for compatibility with existing static schemas.
    public QueryFieldDescriptor(QueryPath path, TypeDescriptor type, boolean nullable, Set<QueryOperator> operators) {
        this(path, type, nullable, operators, false, path.text());
    }

    /// Returns whether this field permits the supplied expression operator.
    public boolean supports(QueryOperator operator) {
        return this.operators.contains(operator);
    }

    /// Names the type of a value for people and editors.
    public String valueType() {
        Class<?> raw = this.type.rawType();
        if (raw == UUID.class) {
            return "UUID";
        }
        if (raw == LocalDate.class) {
            return "DATE";
        }
        if (raw == Instant.class) {
            return "DATETIME";
        }
        if (raw == boolean.class || raw == Boolean.class) {
            return "BOOLEAN";
        }
        if (raw.isEnum() || this.membership) {
            return "ENUM";
        }
        if (Number.class.isAssignableFrom(raw) || (raw.isPrimitive() && raw != char.class)) {
            return "NUMBER";
        }
        return "STRING";
    }
}
