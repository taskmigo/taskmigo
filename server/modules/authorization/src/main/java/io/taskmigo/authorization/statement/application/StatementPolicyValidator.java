package io.taskmigo.authorization.statement.application;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.statement.Scope;

/// Checks that authorization can evaluate a Statement before it is stored.
///
/// A stored Statement that cannot be evaluated denies every request its target covers for everyone who holds it, so
/// runtime creation rejects it instead.
@FunctionalInterface
public interface StatementPolicyValidator {
    /// Rejects a target path or policy that authorization could not evaluate.
    ///
    /// @throws AuthorizationException when the path is malformed or the policy is invalid for the scope and target
    void validate(Scope scope, String method, String path, String policy);
}
