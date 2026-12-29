package io.taskmigo.web.security.accessscope;

import io.taskmigo.authorization.core.AccessScope;
import org.jspecify.annotations.Nullable;
import org.springframework.core.MethodParameter;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

/// Hands a controller the access scope in which its request was decided, and never one that was not decided about.
@Component
public final class SelectedAccessScopeArgumentResolver implements HandlerMethodArgumentResolver {

    @Override
    public boolean supportsParameter(MethodParameter parameter) {
        return (
            parameter.hasParameterAnnotation(SelectedAccessScope.class) &&
            parameter.getParameterType() == AccessScope.class
        );
    }

    @Override
    public AccessScope resolveArgument(
        MethodParameter parameter,
        @Nullable ModelAndViewContainer container,
        NativeWebRequest webRequest,
        @Nullable WebDataBinderFactory binderFactory
    ) {
        return DecidedAccessScope.of(webRequest);
    }
}
