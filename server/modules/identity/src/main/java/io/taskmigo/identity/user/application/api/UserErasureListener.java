package io.taskmigo.identity.user.application.api;

import java.util.UUID;

/// Implemented by a module that holds personal data of a User in records of its own.
///
/// It is called inside the transaction that tombstones the User, before the audit history is scrubbed, with the User's
/// row locked.
public interface UserErasureListener {
    void erase(UUID userId);
}
