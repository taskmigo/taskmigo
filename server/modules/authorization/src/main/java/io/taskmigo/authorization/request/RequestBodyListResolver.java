package io.taskmigo.authorization.request;

import io.taskmigo.authorization.statement.StatementTargetPathMatcher;
import java.util.Set;

/// Tells which lists of a request body the conditions of a Statement can read as `request.body.<name>`.
@FunctionalInterface
public interface RequestBodyListResolver {
    /// Knows no operation, so no condition can name a list.
    RequestBodyListResolver NONE = (method, pathMatcher) -> Set.of();

    /// Returns the lists of texts that every operation accepts which the target covers. There are none when one of them
    /// takes no input, or when the target covers no known operation.
    Set<String> applicable(String method, StatementTargetPathMatcher pathMatcher);
}
