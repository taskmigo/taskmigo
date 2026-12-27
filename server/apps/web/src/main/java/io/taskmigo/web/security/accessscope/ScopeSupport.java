package io.taskmigo.web.security.accessscope;

import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.Objects;

/// Says whether an operation can be decided in an Organization or a Project.
public enum ScopeSupport {
    /// The operation is always decided in the Instance.
    NONE,
    /// The operation is decided in the Instance unless the request selects something else.
    OPTIONAL,
    /// The operation exists only in an Organization or a Project.
    REQUIRED;

    /// Reads what a handler declares with {@link SelectedAccessScope}.
    public static ScopeSupport of(Method handler) {
        return Arrays.stream(handler.getParameters())
            .map(parameter -> parameter.getAnnotation(SelectedAccessScope.class))
            .filter(Objects::nonNull)
            .findFirst()
            .map(selected -> selected.required() ? REQUIRED : OPTIONAL)
            .orElse(NONE);
    }
}
