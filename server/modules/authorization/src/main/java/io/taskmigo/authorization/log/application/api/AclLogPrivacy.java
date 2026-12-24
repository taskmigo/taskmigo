package io.taskmigo.authorization.log.application.api;

import java.util.UUID;

/// Removes personal data from the ACL log.
public interface AclLogPrivacy {
    /// Forgets the names of a user who is deleted permanently, as an actor and as the object of a request. The entries
    /// stay.
    void forgetUser(UUID userId);
}
