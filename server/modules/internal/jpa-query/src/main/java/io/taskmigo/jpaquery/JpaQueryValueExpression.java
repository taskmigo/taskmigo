package io.taskmigo.jpaquery;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

/// Resolves one typed database-side value expression for a Query field.
public interface JpaQueryValueExpression<E, V> {
    @SuppressWarnings("NullableProblems")
    Expression<V> resolve(Root<E> root, CriteriaQuery<?> query, CriteriaBuilder builder);

    Class<V> javaType();

    /// Tests whether the row has no value; override when presence is not visible in the resolved expression.
    default Predicate isAbsent(Root<E> root, CriteriaQuery<?> query, CriteriaBuilder builder) {
        return this.resolve(root, query, builder).isNull();
    }

    /// Tests containment of a literal: a text value contains it as a substring; override for collection membership.
    default Predicate contains(Root<E> root, CriteriaQuery<?> query, CriteriaBuilder builder, String literal) {
        return builder.like(
            this.resolve(root, query, builder).as(String.class),
            JpaQueryExpressionBinder.literalContainsPattern(literal),
            '\\'
        );
    }
}
