package io.taskmigo.authorization.request;

import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.delegation.AccessDelegationException;
import org.jspecify.annotations.Nullable;

/// Opaque handle for the immutable authorization state of one operation.
public interface AuthorizationContext {
    /// Identifies the request attribute used to transport the opaque context between web-layer boundaries.
    String ATTRIBUTE = "taskmigo.authorization.context";

    /// Returns what the request may give. A context that knows nothing about its caller lets it give nothing.
    default AccessDelegation delegation() {
        return change -> {
            if (change.givesAccess()) {
                throw new AccessDelegationException();
            }
        };
    }

    /// Returns the last decision of {@link #delegation}, or null when the request gave no access so far.
    default @Nullable DelegationRuling delegationRuling() {
        return null;
    }

    /// Returns what the request decision was based on, or null when it is unknown.
    default @Nullable AuthorizationEvidence evidence() {
        return null;
    }
}
