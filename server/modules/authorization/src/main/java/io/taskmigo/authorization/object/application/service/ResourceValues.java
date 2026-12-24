package io.taskmigo.authorization.object.application.service;

import io.taskmigo.query.QueryFieldDescriptor;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/// Parses and compares attribute values of a hypothetical resource by the type of their schema field.
final class ResourceValues {

    private ResourceValues() {}

    /// Returns the typed value, or fails when the raw value does not fit the field.
    static Object parse(QueryFieldDescriptor field, Object raw) {
        Class<?> type = field.type().rawType();
        if (field.membership() && raw instanceof List<?> selected) {
            return selected.stream().map(ResourceValues::text).distinct().toList();
        }
        if (type == String.class) {
            return text(raw);
        }
        if (type == Boolean.class || type == boolean.class) {
            if (raw instanceof Boolean) {
                return raw;
            }
            throw mismatch();
        }
        if (isNumber(type)) {
            if (raw instanceof Number) {
                return new BigDecimal(raw.toString());
            }
            throw mismatch();
        }
        if (type == UUID.class) {
            return UUID.fromString(text(raw));
        }
        if (type == Instant.class) {
            return Instant.parse(text(raw));
        }
        if (type == LocalDate.class) {
            return LocalDate.parse(text(raw));
        }
        if (type.isEnum()) {
            String name = text(raw);
            return Arrays.stream(Objects.requireNonNull(type.getEnumConstants()))
                .map(constant -> ((Enum<?>) constant).name())
                .filter(name::equals)
                .findFirst()
                .orElseThrow(ResourceValues::mismatch);
        }
        throw mismatch();
    }

    static boolean same(Object left, Object right) {
        return left instanceof BigDecimal || left instanceof Instant || left instanceof LocalDate
            ? compare(left, right) == 0
            : left.equals(right);
    }

    static int compare(Object left, Object right) {
        return switch (left) {
            case BigDecimal number when right instanceof BigDecimal other -> number.compareTo(other);
            case Instant instant when right instanceof Instant other -> instant.compareTo(other);
            case LocalDate date when right instanceof LocalDate other -> date.compareTo(other);
            default -> throw new IllegalArgumentException("values cannot be compared");
        };
    }

    private static boolean isNumber(Class<?> type) {
        return Number.class.isAssignableFrom(type) || (type.isPrimitive() && type != char.class);
    }

    private static String text(Object raw) {
        if (raw instanceof String text) {
            return text;
        }
        throw mismatch();
    }

    private static IllegalArgumentException mismatch() {
        return new IllegalArgumentException("the value has another type than the attribute");
    }
}
