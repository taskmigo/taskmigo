package io.taskmigo.authorization.log.application;

import org.jspecify.annotations.Nullable;

/// Parses a recorded request body into maps, lists and plain values.
@FunctionalInterface
public interface RequestBodyReader {
    /// @throws IllegalArgumentException when the body is not valid JSON
    @Nullable
    Object read(byte[] body);
}
