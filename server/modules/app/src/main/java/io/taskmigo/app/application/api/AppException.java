package io.taskmigo.app.application.api;

import io.taskmigo.foundation.DomainException;
import io.taskmigo.foundation.DomainFailureType;
import java.io.Serial;

/// Reports that an app or page does not exist, or that the caller may not see it.
public final class AppException extends DomainException {

    @Serial
    private static final long serialVersionUID = 1L;

    public AppException(String message) {
        super(DomainFailureType.NOT_FOUND, message);
    }
}
