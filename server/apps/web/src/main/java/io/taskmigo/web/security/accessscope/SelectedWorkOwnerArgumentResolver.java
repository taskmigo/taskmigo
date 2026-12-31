package io.taskmigo.web.security.accessscope;

import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.organization.model.OwnershipContext;
import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;
import org.springframework.core.MethodParameter;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

/// Hands a controller the owner of the work in whose access scope its request was decided, and never one that was not
/// decided about.
@Component
public final class SelectedWorkOwnerArgumentResolver implements HandlerMethodArgumentResolver {

    private final AccessScopes scopes;

    SelectedWorkOwnerArgumentResolver(AccessScopes scopes) {
        this.scopes = scopes;
    }

    @Override
    public boolean supportsParameter(MethodParameter parameter) {
        return (
            parameter.hasParameterAnnotation(SelectedWorkOwner.class) &&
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
        return switch (accessScope.type()) {
            case ORGANIZATION -> OwnershipContext.organization(accessScope.id());
            case PROJECT -> OwnershipContext.project(
                Objects.requireNonNull(
                    this.scopes.organizationIds(List.of(accessScope.id())).get(accessScope.id()),
                    "The decided Project has no Organization"
                ),
                accessScope.id()
            );
            case INSTANCE -> throw new IllegalStateException("The request was not decided in a scope that owns work");
        };
    }
}
