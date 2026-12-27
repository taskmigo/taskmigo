package io.taskmigo.web.security.objectauthorization;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.http.server.PathContainer;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.springframework.web.util.pattern.PathPattern;
import org.springframework.web.util.pattern.PathPattern.PathMatchInfo;
import org.springframework.web.util.pattern.PathPatternParser;

/// Lists the routes that Statements govern and finds the one that would serve a request.
@Component
public final class ApiRouteCatalog implements SmartInitializingSingleton {

    private final ObjectProvider<RequestMappingHandlerMapping> handlerMappings;
    private List<Entry> entries = List.of();

    ApiRouteCatalog(ObjectProvider<RequestMappingHandlerMapping> handlerMappings) {
        this.handlerMappings = handlerMappings;
    }

    @Override
    public void afterSingletonsInstantiated() {
        this.entries = ApiRoute.discover(this.handlerMappings.getObject())
            .stream()
            .filter(route -> route.path().startsWith("/api/v"))
            .map(route -> new Entry(route, PathPatternParser.defaultInstance.parse(route.path())))
            .sorted(Comparator.comparing((Entry entry) -> entry.route().path()).thenComparing(e -> e.route().method()))
            .toList();
    }

    /// Returns every versioned API route, ordered by path and method.
    public List<ApiRoute> routes() {
        return this.entries.stream().map(Entry::route).toList();
    }

    /// Returns the most specific route for a concrete path. A name in braces stands for any value of a route variable.
    /// A path in a spelling that the server refuses has no route.
    public Optional<ApiRoute> find(String method, String path) {
        return this.entry(method, path).map(Entry::route);
    }

    /// Returns the values that a concrete path has for the variables of its route, such as {@code userId}.
    /// A path in a spelling that the server refuses has none.
    public Map<String, String> variables(String method, String path) {
        return this.entry(method, path)
            .flatMap(entry -> Optional.ofNullable(entry.pattern().matchAndExtract(PathContainer.parsePath(path))))
            .map(PathMatchInfo::getUriVariables)
            .orElse(Map.of());
    }

    private Optional<Entry> entry(String method, String path) {
        if (!ApiAddress.isPlain(path.replace("{", "").replace("}", ""))) {
            return Optional.empty();
        }
        PathContainer container = PathContainer.parsePath(path);
        return this.entries
            .stream()
            .filter(entry -> entry.route().method().equals("*") || entry.route().method().equals(method))
            .filter(entry -> entry.pattern().matches(container))
            .min(Comparator.comparing(Entry::pattern));
    }

    private record Entry(ApiRoute route, PathPattern pattern) {}
}
