package io.taskmigo.web.security.objectauthorization;

import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.security.accessscope.ScopeSupport;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/// One application route as Statements see it.
///
/// @param method the HTTP method, or {@code *} when the handler accepts every method
/// @param path the path template with the API version filled in
/// @param operation the query operation that exposes resources to Object Statements, or null without one
/// @param scopes whether a request can select an Organization or a Project
public record ApiRoute(String method, String path, @Nullable String operation, ScopeSupport scopes) {
    /// Lists every route of the Spring MVC handlers.
    static List<ApiRoute> discover(RequestMappingHandlerMapping handlers) {
        return handlers
            .getHandlerMethods()
            .entrySet()
            .stream()
            .flatMap(entry -> routes(entry.getKey(), entry.getValue()).stream())
            .toList();
    }

    private static List<ApiRoute> routes(RequestMappingInfo mapping, HandlerMethod handler) {
        QueryOperation declared = handler.getMethodAnnotation(QueryOperation.class);
        String operation = declared == null ? null : declared.value();
        ScopeSupport scopes = ScopeSupport.of(handler.getMethod());
        String version = mapping.getVersionCondition().getVersion();
        List<String> methods = mapping.getMethodsCondition().getMethods().isEmpty()
            ? List.of("*")
            : mapping.getMethodsCondition().getMethods().stream().map(RequestMethod::name).toList();
        return mapping
            .getPatternValues()
            .stream()
            .map(pattern -> version == null ? pattern : pattern.replace("{version}", version))
            .flatMap(route -> methods.stream().map(method -> new ApiRoute(method, route, operation, scopes)))
            .toList();
    }
}
