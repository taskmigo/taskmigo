package io.taskmigo.authorization.request;

import org.jspecify.annotations.Nullable;

/// Opaque handle for the immutable authorization state of one operation.
public interface AuthorizationContext {
    /// Identifies the request attribute used to transport the opaque context between web-layer boundaries.
    String ATTRIBUTE = "taskmigo.authorization.context";

    /// Returns what the request decision was based on, or null when it is unknown.
    default @Nullable AuthorizationEvidence evidence() {
        return null;
    }
}
