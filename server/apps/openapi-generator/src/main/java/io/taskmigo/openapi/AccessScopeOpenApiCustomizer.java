package io.taskmigo.openapi;

import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.media.UUIDSchema;
import io.swagger.v3.oas.models.parameters.Parameter;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.web.security.accessscope.AccessScopeSelection;
import io.taskmigo.web.security.accessscope.ScopeSupport;
import io.taskmigo.web.security.accessscope.SelectedWorkOwner;
import org.springdoc.core.customizers.OperationCustomizer;
import org.springdoc.core.utils.SpringDocUtils;
import org.springframework.web.method.HandlerMethod;

/// Documents how to select an Organization or a Project wherever an operation supports it.
final class AccessScopeOpenApiCustomizer implements OperationCustomizer {

    static {
        // The server fills these in, so they are not parameters of an operation.
        SpringDocUtils.getConfig().addRequestWrapperToIgnore(AuthorizationContext.class, AccessScope.class);
        SpringDocUtils.getConfig().addAnnotationsToIgnore(SelectedWorkOwner.class);
    }

    @Override
    public Operation customize(Operation operation, HandlerMethod handler) {
        ScopeSupport support = ScopeSupport.of(handler.getMethod());
        if (support == ScopeSupport.NONE) {
            return operation;
        }
        if (support == ScopeSupport.WORK) {
            return operation
                .addParametersItem(
                    identity(
                        AccessScopeSelection.ORGANIZATION,
                        "The Organization to work in. Omit it for the default Organization."
                    )
                )
                .addParametersItem(
                    identity(AccessScopeSelection.PROJECT, "Works in this Project of the Organization.")
                );
        }
        return operation
            .addParametersItem(
                identity(
                    AccessScopeSelection.ORGANIZATION,
                    "Decides the request in this Organization, or in one of its Projects, instead of the Instance."
                ).required(support == ScopeSupport.REQUIRED)
            )
            .addParametersItem(
                identity(AccessScopeSelection.PROJECT, "Decides the request in this Project of the Organization.")
            );
    }

    private static Parameter identity(String name, String description) {
        return new Parameter().in("query").name(name).description(description).schema(new UUIDSchema());
    }
}
