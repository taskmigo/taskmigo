package io.taskmigo.authorization.delegation.application.api;

import io.taskmigo.authorization.core.AccessScope;

/// Refuses a change of access that the current state of its access scope does not allow.
///
/// The module that knows the owner of an access scope implements it.
public interface AccessChangeGuard {
    /// Keeps the access scope open to changes until the running transaction ends.
    ///
    /// @throws io.taskmigo.authorization.delegation.AccessDelegationException when nobody may change its access now
    void requireChangeable(AccessScope accessScope);
}
