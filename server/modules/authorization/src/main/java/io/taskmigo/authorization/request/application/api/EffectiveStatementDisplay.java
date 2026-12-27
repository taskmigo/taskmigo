package io.taskmigo.authorization.request.application.api;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Publishes a display-only view of a User's effective Statements.
///
/// The view carries only each Statement's code and description. Effect, scope, target, condition and grant provenance
/// never leave the authorization module through it. Callers remain responsible for authorizing the request and the
/// target User before asking.
public interface EffectiveStatementDisplay {
    /// Resolves the User's current effective Statements of the Instance from authoritative persistence.
    ///
    /// Each Statement appears exactly once, however many grants or operations it covers.
    ///
    /// @param userId the User whose effective Statements are listed
    /// @return the Statements ordered by code
    List<Item> list(UUID userId);

    /// The display fields of one Statement.
    record Item(String code, @Nullable String description) {}
}
