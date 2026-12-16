package io.taskmigo.web.api.support.query;

import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryPredicates;
import java.util.Objects;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;

/// Resolves public HTTP query parameters against the Query operation declared by the current handler.
@Component
public final class ListQueryResolver {

    private final ListQueryOptionsCompiler compiler;
    private final QueryRequestContextResolver contexts;

    public ListQueryResolver(ListQueryOptionsCompiler compiler, QueryRequestContextResolver contexts) {
        this.compiler = Objects.requireNonNull(compiler);
        this.contexts = Objects.requireNonNull(contexts);
    }

    public <Q> ListQuerySpec<Q> resolve(ListQueryOptions request) {
        ResolvedQueryRequestContext context = this.contexts.resolve();
        return this.compiler.compile(context.schema().operation(), request, context.queryContext());
    }

    /// Compiles independent quick and advanced filters, preventing one expression from escaping the other.
    public <Q> ListQuerySpec<Q> resolve(ListQueryOptions request, @Nullable String quickFilterBy) {
        ListQuerySpec<Q> advanced = this.resolve(request);
        if (quickFilterBy == null || quickFilterBy.isBlank()) {
            return advanced;
        }
        ListQueryOptions quick = new ListQueryOptions();
        quick.setFilterBy(quickFilterBy);
        ListQuerySpec<Q> simple = this.resolve(quick);
        return new ListQuerySpec<>(
            QueryPredicates.standard().and(simple.predicate(), advanced.predicate()),
            advanced.context(),
            advanced.sorting()
        );
    }
}
