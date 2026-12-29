package io.taskmigo.web.security.accessscope;

import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.media.Schema;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/// Receives the Organization whose work the request concerns as an `OwnershipContext`, and marks the operation as one
/// that is decided there.
///
/// A request selects the Organization with {@code organizationId}; without it, it concerns the default Organization.
/// Work never belongs to the Instance, so access that someone has only in the Instance does not reach it.
@Documented
@Target(ElementType.PARAMETER)
@Retention(RetentionPolicy.RUNTIME)
@Parameter(
    name = AccessScopeSelection.ORGANIZATION,
    in = ParameterIn.QUERY,
    description = "The Organization to work in. Omit it for the default Organization.",
    schema = @Schema(type = "string", format = "uuid")
)
public @interface SelectedOrganization {}
