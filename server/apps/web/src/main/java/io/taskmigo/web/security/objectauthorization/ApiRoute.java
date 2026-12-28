package io.taskmigo.web.security.objectauthorization;

import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.security.accessscope.ScopeSupport;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.RecordComponent;
import java.lang.reflect.Type;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.core.MethodParameter;
import org.springframework.web.bind.annotation.RequestBody;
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
/// @param bodyLists the names of the lists of texts or ids in the request body, the only input that conditions can read
public record ApiRoute(
    String method,
    String path,
    @Nullable String operation,
    ScopeSupport scopes,
    Set<String> bodyLists
) {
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
        Set<String> bodyLists = bodyLists(handler);
        String version = mapping.getVersionCondition().getVersion();
        List<String> methods = mapping.getMethodsCondition().getMethods().isEmpty()
            ? List.of("*")
            : mapping.getMethodsCondition().getMethods().stream().map(RequestMethod::name).toList();
        return mapping
            .getPatternValues()
            .stream()
            .map(pattern -> version == null ? pattern : pattern.replace("{version}", version))
            .flatMap(route -> methods.stream().map(method -> new ApiRoute(method, route, operation, scopes, bodyLists)))
            .toList();
    }

    private static Set<String> bodyLists(HandlerMethod handler) {
        return Arrays.stream(handler.getMethodParameters())
            .filter(parameter -> parameter.hasParameterAnnotation(RequestBody.class))
            .map(MethodParameter::getParameterType)
            .filter(Class::isRecord)
            .flatMap(body -> Stream.of(Objects.requireNonNull(body.getRecordComponents())))
            .filter(component -> isListOfTexts(component.getGenericType()))
            .map(RecordComponent::getName)
            .collect(Collectors.toUnmodifiableSet());
    }

    private static boolean isListOfTexts(Type type) {
        return (
            type instanceof ParameterizedType generic &&
            generic.getRawType() instanceof Class<?> raw &&
            Collection.class.isAssignableFrom(raw) &&
            Set.<Type>of(String.class, UUID.class).contains(generic.getActualTypeArguments()[0])
        );
    }
}
