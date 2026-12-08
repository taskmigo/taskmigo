package io.taskmigo.ticket.type.domain;

import java.math.BigDecimal;
import java.util.Objects;
import java.util.regex.Pattern;

/// Represents a validated opaque OKLCH color with a canonical decimal representation.
public record OklchColor(String value) {
    /// The maximum length of three bounded decimal components and their delimiters.
    public static final int MAX_LENGTH = 35;

    /// Uses bounded quantifiers only; no unbounded or nested repetition over input.
    public static final String PATTERN =
        "^oklch[(](0([.][0-9]{1,6})?|1([.]0{1,6})?) (0([.][0-3][0-9]{0,5}|[.]40{0,5})?) (0|[1-9][0-9]?|[12][0-9]{2}|3[0-5][0-9])([.][0-9]{1,6})?[)]$";

    public static final String DEFAULT_VALUE = "oklch(0.55 0 0)";

    public static final OklchColor NEUTRAL;

    private static final Pattern FORMAT = Pattern.compile(PATTERN);

    static {
        NEUTRAL = new OklchColor(DEFAULT_VALUE);
    }

    public OklchColor {
        Objects.requireNonNull(value);
        if (value.length() > MAX_LENGTH || !FORMAT.matcher(value).matches()) {
            throw new IllegalArgumentException("Color must be an opaque OKLCH value with bounded decimal components");
        }
        String[] components = value.substring("oklch(".length(), value.length() - 1).split(" ");
        value = "oklch(" + decimal(components[0]) + " " + decimal(components[1]) + " " + decimal(components[2]) + ")";
    }

    private static String decimal(String component) {
        return new BigDecimal(component).stripTrailingZeros().toPlainString();
    }
}
