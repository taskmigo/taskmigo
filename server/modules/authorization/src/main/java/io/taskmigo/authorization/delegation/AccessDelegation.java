package io.taskmigo.authorization.delegation;

/// Says what the caller of one request may give.
///
/// Every operation that changes what a Role, Group or User has receives one. Being allowed to call the operation is not
/// enough.
@FunctionalInterface
public interface AccessDelegation {
    /// Accepts a change that gives nothing or only what the caller may give. Call it in the transaction of the change.
    ///
    /// @throws AccessDelegationException when the change must not be stored
    void require(AccessChange change);
}
