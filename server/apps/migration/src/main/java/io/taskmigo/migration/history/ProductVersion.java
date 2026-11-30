package io.taskmigo.migration.history;

import java.math.BigInteger;
import java.util.Objects;
import java.util.regex.Pattern;

/// Compares the supported product version format, including unreleased SNAPSHOT builds.
public record ProductVersion(
    String value,
    BigInteger major,
    BigInteger minor,
    BigInteger patch,
    boolean snapshot
) implements Comparable<ProductVersion> {
    private static final Pattern FORMAT = Pattern.compile(
        "(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(-SNAPSHOT)?"
    );

    public static ProductVersion parse(String value) {
        var match = FORMAT.matcher(value);
        if (!match.matches() || value.length() > 100) {
            throw new IllegalArgumentException("Invalid Taskmigo product version: " + value);
        }
        return new ProductVersion(
            value,
            new BigInteger(Objects.requireNonNull(match.group(1))),
            new BigInteger(Objects.requireNonNull(match.group(2))),
            new BigInteger(Objects.requireNonNull(match.group(3))),
            match.group(4) != null
        );
    }

    @Override
    public int compareTo(ProductVersion other) {
        int result = this.major.compareTo(other.major);
        if (result == 0) {
            result = this.minor.compareTo(other.minor);
        }
        if (result == 0) {
            result = this.patch.compareTo(other.patch);
        }
        return result == 0 ? Boolean.compare(other.snapshot, this.snapshot) : result;
    }
}
