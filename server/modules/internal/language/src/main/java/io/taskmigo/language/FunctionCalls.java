package io.taskmigo.language;

import java.util.List;
import org.jspecify.annotations.Nullable;

/// Answers the calls of functions that an {@link EnvironmentSchema} declares.
///
/// The consumer that declares a function also implements it. An exception fails the evaluation.
@FunctionalInterface
public interface FunctionCalls {
    /// Answers no call, for an environment that declares no function.
    FunctionCalls NONE = (name, _) -> {
        throw new IllegalArgumentException("function is not available: " + name);
    };

    /// Returns the answer, which must have the declared type.
    ///
    /// @param arguments the values in the order of the declared parameters
    Object call(String name, List<@Nullable Object> arguments);
}
