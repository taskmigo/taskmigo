package io.taskmigo.authorization.request.application.model;

import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import io.taskmigo.authorization.request.DelegationRuling;
import org.jspecify.annotations.Nullable;

/// Carries the immutable authorization state and normalized target for one authorization operation.
public record AuthorizationOperation(
    AuthorizationSnapshot snapshot,
    String method,
    String path,
    @Nullable AuthorizationEvidence evidence,
    JudgedDelegation judgedDelegation
) implements AuthorizationContext {
    @Override
    public AccessDelegation delegation() {
        return this.judgedDelegation;
    }

    @Override
    public @Nullable DelegationRuling delegationRuling() {
        return this.judgedDelegation.ruling();
    }

    /// Decides what one request may give and remembers the last decision.
    public interface JudgedDelegation extends AccessDelegation {
        /// Returns the last decision, or null when there was none.
        @Nullable
        DelegationRuling ruling();
    }
}
