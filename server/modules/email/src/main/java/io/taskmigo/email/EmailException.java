package io.taskmigo.email;

import io.taskmigo.foundation.DomainException;
import io.taskmigo.foundation.DomainFailureType;
import java.io.Serial;

/// Reports why an email operation was refused, with a stable code that a caller can act on.
public final class EmailException extends DomainException {

    @Serial
    private static final long serialVersionUID = 1L;

    public enum Code {
        /// A field of the request has a value that email cannot use.
        INVALID_HOST(DomainFailureType.UNPROCESSABLE),
        INVALID_PORT(DomainFailureType.UNPROCESSABLE),
        INVALID_TRANSPORT(DomainFailureType.UNPROCESSABLE),
        INVALID_SENDER_NAME(DomainFailureType.UNPROCESSABLE),
        INVALID_SENDER_ADDRESS(DomainFailureType.UNPROCESSABLE),
        INVALID_REPLY_TO(DomainFailureType.UNPROCESSABLE),
        INVALID_USERNAME(DomainFailureType.UNPROCESSABLE),
        INVALID_PASSWORD(DomainFailureType.UNPROCESSABLE),
        PASSWORD_REQUIRED(DomainFailureType.UNPROCESSABLE),
        INVALID_ADDRESS(DomainFailureType.UNPROCESSABLE),
        /// The configuration changed since the caller read it.
        VERSION_CONFLICT(DomainFailureType.CONFLICT),
        NOT_CONFIGURED(DomainFailureType.CONFLICT),
        KEY_UNAVAILABLE(DomainFailureType.CONFLICT),
        BROKER_NOT_SET(DomainFailureType.CONFLICT),
        TEST_SENDING(DomainFailureType.CONFLICT),
        /// The requester has used up the accepted tests of the current window.
        TOO_MANY_TESTS(DomainFailureType.CONFLICT),
        /// Object Statements do not let the caller act on the mail server.
        NOT_ALLOWED(DomainFailureType.NOT_FOUND);

        private final DomainFailureType type;

        Code(DomainFailureType type) {
            this.type = type;
        }
    }

    private final Code code;

    public EmailException(Code code, String message) {
        super(code.type, message);
        this.code = code;
    }

    public Code code() {
        return this.code;
    }
}
