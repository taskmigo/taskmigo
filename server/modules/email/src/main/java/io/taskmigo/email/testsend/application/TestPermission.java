package io.taskmigo.email.testsend.application;

import java.util.UUID;

/// Asks the installed Statements whether a User may still send a test, outside a request of that User.
public interface TestPermission {
    boolean maySend(UUID userId, String username);
}
