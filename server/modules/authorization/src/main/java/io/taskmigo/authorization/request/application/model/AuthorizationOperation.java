package io.taskmigo.authorization.request.application.model;

import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import org.jspecify.annotations.Nullable;

/// Carries the immutable authorization state and normalized target for one authorization operation.
public record AuthorizationOperation(
    AuthorizationSnapshot snapshot,
    String method,
    String path,
    @Nullable AuthorizationEvidence evidence
) implements AuthorizationContext {}
