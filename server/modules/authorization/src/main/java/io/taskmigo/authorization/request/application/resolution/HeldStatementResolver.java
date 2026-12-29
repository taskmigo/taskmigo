package io.taskmigo.authorization.request.application.resolution;

import java.util.List;
import java.util.UUID;

/// Resolves what a User has in every access scope at once, for questions about more than one of them.
@FunctionalInterface
public interface HeldStatementResolver {
    /// Returns every Statement that the User has now, whichever access scopes it applies to.
    List<EffectiveStatement> resolveEverywhere(UUID userId);
}
