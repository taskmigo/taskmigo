package io.taskmigo.authorization.request;

import java.io.Serial;

/// Says that a condition cannot know what a request sends, so whatever depends on it must fail.
public final class UnreadableBodyException extends RuntimeException {

    @Serial
    private static final long serialVersionUID = 1L;

    public UnreadableBodyException() {
        super("The request body cannot be read");
    }
}
