package io.taskmigo.organization.application.api;

import io.taskmigo.foundation.DomainException;
import io.taskmigo.foundation.DomainFailureType;
import java.io.Serial;

/// Reports an unknown Organization or a refused change independently of HTTP transport.
public final class OrganizationException extends DomainException {

    @Serial
    private static final long serialVersionUID = 1L;

    public OrganizationException(DomainFailureType type, String message) {
        super(type, message);
    }

    public OrganizationException(DomainFailureType type, String message, Throwable cause) {
        super(type, message, cause);
    }

    /// Reports a selection that does not exist or must not be revealed.
    public static OrganizationException unknown() {
        return new OrganizationException(DomainFailureType.NOT_FOUND, "Unknown Organization");
    }

    /// Reports a Project that the Organization does not have.
    public static OrganizationException unknownProject() {
        return new OrganizationException(DomainFailureType.NOT_FOUND, "Unknown Project");
    }
}
