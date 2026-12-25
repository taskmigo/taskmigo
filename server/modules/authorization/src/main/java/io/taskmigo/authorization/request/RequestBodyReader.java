package io.taskmigo.authorization.request;

import java.util.List;
import org.jspecify.annotations.Nullable;

/// Gives Request conditions the lists of a request body, which they read as `request.body.<field>`.
@FunctionalInterface
public interface RequestBodyReader {
    /// The body of a request that has none.
    RequestBodyReader EMPTY = _ -> null;

    /// Returns the texts in a list, or null when the body does not have the field.
    ///
    /// @throws UnreadableBodyException when the body or the list cannot be read
    @Nullable
    List<String> list(String field);
}
