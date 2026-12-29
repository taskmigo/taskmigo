package io.taskmigo.authorization.statement.application;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Scope;

/// Checks that authorization can evaluate a Statement before it is stored.
///
/// A stored Statement that cannot be evaluated denies every request its target covers for everyone who holds it, so
/// runtime creation rejects it instead.
public interface StatementPolicyValidator {
    /// Rejects a target path or policy that authorization could not evaluate.
    ///
    /// Only a Statement that counts in a single access scope can name the runtime fields of that access scope. One that
    /// counts in several must be possible in all of them, and each has fields of its own.
    ///
    /// @throws AuthorizationException when the path is malformed or the policy is invalid for the scope and target
    void validate(Scope scope, String method, String path, String policy, Applicability applicability);

    /// Rejects a UI target or a UI condition that authorization could not evaluate.
    ///
    /// @throws AuthorizationException when the target is no pattern of names or the condition is invalid
    void validateUi(String resource, String policy, Applicability applicability);
}
