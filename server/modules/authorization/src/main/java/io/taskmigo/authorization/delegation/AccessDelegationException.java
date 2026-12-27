package io.taskmigo.authorization.delegation;

import java.io.Serial;

/// Refuses a change that gives access which its caller may not give.
public final class AccessDelegationException extends RuntimeException {

    @Serial
    private static final long serialVersionUID = 1L;

    public AccessDelegationException() {
        super("The change gives access that is not delegated");
    }
}
