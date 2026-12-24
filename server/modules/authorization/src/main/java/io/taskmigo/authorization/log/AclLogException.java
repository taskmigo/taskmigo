package io.taskmigo.authorization.log;

import io.taskmigo.foundation.DomainException;
import io.taskmigo.foundation.DomainFailureType;
import java.io.Serial;

/// Reports that the ACL log has no such request for this reader.
public final class AclLogException extends DomainException {

    @Serial
    private static final long serialVersionUID = 1L;

    public AclLogException(String message) {
        super(DomainFailureType.NOT_FOUND, message);
    }
}
