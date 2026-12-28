package io.taskmigo.web.security.accessscope;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/// Receives the access scope in which the request was decided, and marks the operation as one that can select it.
///
/// A request selects an Organization with {@code organizationId}, and a Project with {@code projectId} beside it. An
/// operation without this annotation refuses such a request, so that it never answers from the Instance instead.
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.PARAMETER)
public @interface SelectedAccessScope {
    /// Whether the operation refuses a request without a selection.
    boolean required() default false;

    /// Whether an operation that does not require a selection only reads although its method says otherwise, so that it
    /// also accepts what is archived.
    boolean readOnly() default false;
}
