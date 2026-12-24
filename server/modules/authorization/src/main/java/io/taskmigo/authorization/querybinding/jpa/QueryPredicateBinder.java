package io.taskmigo.authorization.querybinding.jpa;

import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryPredicate;
import org.springframework.data.jpa.domain.Specification;

/// Binds one Access Control-owned Query Predicate to its persistence model.
public interface QueryPredicateBinder<Q, E> {
    /// Returns the logical query contract accepted by this binder.
    Class<Q> queryType();

    /// Returns the persistence entity queried by this binder.
    Class<E> domainType();

    /// Converts a trusted logical predicate over static fields into a database-side specification.
    default Specification<E> bind(QueryPredicate<Q> predicate) {
        return this.bind(predicate, QueryFieldContext.empty());
    }

    /// Converts a trusted logical predicate, resolving runtime fields with the given context.
    Specification<E> bind(QueryPredicate<Q> predicate, QueryFieldContext context);
}
