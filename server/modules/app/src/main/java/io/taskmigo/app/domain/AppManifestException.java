package io.taskmigo.app.domain;

import java.io.Serial;

/// Reports an app manifest that cannot be installed, naming the place and the reason.
public final class AppManifestException extends RuntimeException {

    @Serial
    private static final long serialVersionUID = 1L;

    public AppManifestException(String message) {
        super(message);
    }

    public AppManifestException(String message, Throwable cause) {
        super(message, cause);
    }
}
