package io.taskmigo.web.security.objectauthorization;

import io.taskmigo.authorization.request.RequestBodyListResolver;
import io.taskmigo.authorization.statement.StatementTargetPathMatcher;
import io.taskmigo.authorization.statement.StatementTargetPaths;
import io.taskmigo.web.api.support.SelfServiceRoutes;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.http.server.PathContainer;
import org.springframework.stereotype.Component;
import org.springframework.util.ConcurrentLruCache;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.springframework.web.util.pattern.PathPattern;
import org.springframework.web.util.pattern.PathPattern.PathMatchInfo;
import org.springframework.web.util.pattern.PathPatternParser;

/// Lists the routes that Statements govern and finds the one that would serve a request.
@Component
public final class ApiRouteCatalog implements RequestBodyListResolver, SmartInitializingSingleton {

    /// Routes do not change, and every request asks again for the Statements that cover it.
    private static final int REMEMBERED_TARGETS = 1000;

    /// A request compares targets that are not remembered, so this is less than a change of access may take.
    private static final long MAX_WORK = 1_000_000;

    private final ObjectProvider<RequestMappingHandlerMapping> handlerMappings;
    private final ConcurrentLruCache<Target, Set<String>> applicable = new ConcurrentLruCache<>(
        REMEMBERED_TARGETS,
        this::commonLists
    );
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
        this.applicable.clear();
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

    /// Returns the lists that a concrete request can send.
    public Set<String> bodyLists(String method, String path) {
        return this.find(method, path).map(ApiRoute::bodyLists).orElse(Set.of());
    }

    @Override
    public Set<String> applicable(String method, StatementTargetPathMatcher pathMatcher) {
        return this.applicable.get(new Target(method, pathMatcher.expression()));
    }

    /// Compares address patterns and not examples, because a target may name single resources among others. When that
    /// takes too much work, more routes count as covered, which leaves fewer lists.
    private Set<String> commonLists(Target target) {
        StatementTargetPaths paths = new StatementTargetPaths(MAX_WORK);
        return this.entries
            .stream()
            .map(Entry::route)
            .filter(
                route ->
                    List.of(target.method(), route.method()).contains("*") || route.method().equals(target.method())
            )
            .filter(route -> !SelfServiceRoutes.contains(route.path()))
            .filter(route -> paths.mayCover(target.path(), route.path()))
            .map(ApiRoute::bodyLists)
            .reduce(ApiRouteCatalog::common)
            .orElse(Set.of());
    }

    private static Set<String> common(Set<String> lists, Set<String> others) {
        return lists.stream().filter(others::contains).collect(Collectors.toUnmodifiableSet());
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

    private record Target(String method, String path) {}
}
