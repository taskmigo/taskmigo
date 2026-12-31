package io.taskmigo.web.security.accessscope;

import java.lang.reflect.Method;
import java.lang.reflect.Parameter;

/// Says where an operation can be decided.
public enum ScopeSupport {
    /// The operation is always decided in the Instance.
    NONE,
    /// The operation is decided in the Instance unless the request selects something else.
    OPTIONAL,
    /// Like {@link #OPTIONAL}, but the operation only reads whatever its method is.
    OPTIONAL_READING,
    /// The operation exists only in an Organization or a Project.
    REQUIRED,
    /// The operation concerns the work of one Organization or Project, which is that of the default Organization without a
    /// selection.
    WORK;

    /// Reads what a handler declares with {@link SelectedAccessScope} or {@link SelectedWorkOwner}.
    public static ScopeSupport of(Method handler) {
        for (Parameter parameter : handler.getParameters()) {
            if (parameter.isAnnotationPresent(SelectedWorkOwner.class)) {
                return WORK;
            }
            SelectedAccessScope selected = parameter.getAnnotation(SelectedAccessScope.class);
            if (selected != null) {
                if (selected.required()) {
                    return REQUIRED;
                }
                return selected.readOnly() ? OPTIONAL_READING : OPTIONAL;
            }
        }
        return NONE;
    }
}
