package io.taskmigo.web.security.accessscope;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.organization.model.OwnershipContext;
import org.jspecify.annotations.Nullable;
import org.springframework.core.MethodParameter;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

/// Hands a controller the Organization in which its request was decided, and never one that was not decided about.
@Component
public final class SelectedOrganizationArgumentResolver implements HandlerMethodArgumentResolver {

    @Override
    public boolean supportsParameter(MethodParameter parameter) {
        return (
            parameter.hasParameterAnnotation(SelectedOrganization.class) &&
            parameter.getParameterType() == OwnershipContext.class
        );
    }

    @Override
    public OwnershipContext resolveArgument(
        MethodParameter parameter,
        @Nullable ModelAndViewContainer container,
        NativeWebRequest webRequest,
        @Nullable WebDataBinderFactory binderFactory
    ) {
        AccessScope accessScope = DecidedAccessScope.of(webRequest);
        if (accessScope.type() != AccessScope.Type.ORGANIZATION) {
            throw new IllegalStateException("The request was not decided in an Organization");
        }
        return OwnershipContext.organization(accessScope.id());
    }
}
