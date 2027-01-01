package io.taskmigo.identity.user.application;

import io.taskmigo.identity.user.application.api.UserLockService;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import java.util.UUID;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Locks a User row for the transaction of the caller, which has to have one.
@Transactional(propagation = Propagation.MANDATORY)
public class DefaultUserLockService implements UserLockService {

    private final UserCommandService users;

    public DefaultUserLockService(UserCommandService users) {
        this.users = users;
    }

    @Override
    public void lock(UUID userId) {
        this.users.lock(userId);
    }
}
