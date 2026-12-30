package io.taskmigo.identity.affiliation;

import io.taskmigo.foundation.DomainException;
import io.taskmigo.foundation.DomainFailureType;
import java.io.Serial;

/// Reports why a membership or an engagement cannot be read or changed.
public final class AffiliationException extends DomainException {

    @Serial
    private static final long serialVersionUID = 1L;

    public enum Type {
        INVALID_INPUT,
        NOT_FOUND,
        CONFLICT,
    }

    public AffiliationException(Type type, String message) {
        super(DomainFailureType.valueOf(type.name()), message);
    }
}
