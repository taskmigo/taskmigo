package io.taskmigo.authorization.delegation.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.subject.SubjectRef;
import java.util.UUID;

/// Reads what Roles, Groups and Users have, as the current transaction sees it.
///
/// Whoever changes access locks the access scope first, reads the state, makes the change and reads the state again.
public interface AccessInventory {
    /// Lets no other transaction change access in the access scope before this one ends.
    ///
    /// @throws io.taskmigo.authorization.delegation.AccessDelegationException when nobody may change its access now
    void lock(AccessScope accessScope);

    /// Returns what a Role of the access scope gives. A Role that does not exist gives nothing.
    AccessState ofRole(AccessScope accessScope, UUID roleId);

    /// Returns what a Statement gives to those who have it, which is nothing while nobody has it.
    AccessState ofStatement(UUID statementId);

    /// Returns what a Group of the access scope gives to its members.
    AccessState ofGroup(AccessScope accessScope, SubjectRef group);

    /// Returns everything that a User has, whichever access scope owns it.
    AccessState ofUser(UUID userId);
}
