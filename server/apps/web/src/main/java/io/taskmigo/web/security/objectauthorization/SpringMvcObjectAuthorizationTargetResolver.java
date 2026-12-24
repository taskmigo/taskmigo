package io.taskmigo.web.security.objectauthorization;

import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.statement.StatementTargetPathMatcher;
import io.taskmigo.query.QuerySchemaView;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/// Derives Object Authorization target metadata from Spring MVC handler mappings and declared query operations.
@Component
@Primary
public final class SpringMvcObjectAuthorizationTargetResolver
    implements ObjectAuthorizationTargetResolver, SmartInitializingSingleton
{

    private final ObjectProvider<RequestMappingHandlerMapping> handlerMappings;
    private final List<QuerySchemaView> schemas;
    private List<Route> routes = List.of();

    public SpringMvcObjectAuthorizationTargetResolver(
        ObjectProvider<RequestMappingHandlerMapping> handlerMappings,
        List<QuerySchemaView> schemas
    ) {
        this.handlerMappings = handlerMappings;
        this.schemas = List.copyOf(schemas);
    }

    @Override
    public void afterSingletonsInstantiated() {
        this.routes = ApiRoute.discover(this.handlerMappings.getObject())
            .stream()
            .filter(route -> route.operation() != null)
            .map(route -> new Route(route.method(), route.path(), this.schema(route)))
            .toList();
    }

    @Override
    public List<QuerySchemaView> applicable(String method, StatementTargetPathMatcher pathMatcher) {
        return this.routes
            .stream()
            .filter(route -> route.matches(method, pathMatcher))
            .map(Route::schema)
            .distinct()
            .toList();
    }

    private QuerySchemaView schema(ApiRoute route) {
        List<QuerySchemaView> matches = this.schemas
            .stream()
            .filter(candidate -> candidate.operation().equals(route.operation()))
            .toList();
        if (matches.size() != 1) {
            throw new IllegalStateException(
                "Expected exactly one Object Authorization Query Schema for operation " +
                    route.operation() +
                    ", found " +
                    matches.size()
            );
        }
        return matches.getFirst();
    }

    private record Route(String method, String path, QuerySchemaView schema) {
        private boolean matches(String statementMethod, StatementTargetPathMatcher pathMatcher) {
            return (
                ("*".equals(statementMethod) || "*".equals(this.method) || this.method.equals(statementMethod)) &&
                pathMatcher.matches(this.path)
            );
        }
    }
}
