package io.taskmigo.web.security.accessscope;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/// Receives the owner of the work that the request concerns as an `OwnershipContext`, and marks the operation as one
/// that is decided there.
///
/// A request selects an Organization with {@code organizationId}, and one of its Projects also with {@code projectId};
/// without either, it concerns the default Organization. Work never belongs to the Instance, so access that someone has
/// only in the Instance does not reach it.
@Documented
@Target(ElementType.PARAMETER)
@Retention(RetentionPolicy.RUNTIME)
public @interface SelectedWorkOwner {}
