package io.taskmigo.authorization.request;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.language.FunctionCalls;

/// Answers the functions of conditions.
@FunctionalInterface
public interface ConditionFunctions {
    /// Returns the functions for the Statements of one access scope, which see nothing of the others.
    FunctionCalls of(AccessScope owner);
}
