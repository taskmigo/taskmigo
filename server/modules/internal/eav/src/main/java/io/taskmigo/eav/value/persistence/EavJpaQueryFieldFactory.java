package io.taskmigo.eav.value.persistence;

import io.taskmigo.eav.query.EavQueryField;
import io.taskmigo.eav.query.jpa.EavJpaQueryFieldProvider;
import io.taskmigo.jpaquery.JpaPath;
import io.taskmigo.jpaquery.JpaQueryValueExpression;
import io.taskmigo.jpaquery.QueryField;
import io.taskmigo.query.QueryOperator;
import io.taskmigo.query.QueryPath;
import io.taskmigo.query.TypeDescriptor;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.query.criteria.HibernateCriteriaBuilder;
import org.springframework.stereotype.Component;

@Component
final class EavJpaQueryFieldFactory implements EavJpaQueryFieldProvider {

    @Override
    public <E> QueryField<E, ? extends Object> create(EavQueryField field, JpaPath<E, UUID> schemaInstancePath) {
        return switch (field.dataType()) {
            case STRING -> createTyped(field, schemaInstancePath, String.class, "stringValue");
            case NUMBER -> createTyped(field, schemaInstancePath, BigDecimal.class, "numberValue");
            case BOOLEAN -> createTyped(field, schemaInstancePath, Boolean.class, "booleanValue");
            case DATE -> createTyped(field, schemaInstancePath, LocalDate.class, "dateValue");
            case DATETIME -> createTyped(field, schemaInstancePath, Instant.class, "dateTimeValue");
            case UUID -> createTyped(field, schemaInstancePath, UUID.class, "uuidValue");
            case ENUM -> createField(field, String.class, new EnumExpression<>(field, schemaInstancePath)).membership();
        };
    }

    private static <E, V> QueryField<E, V> createTyped(
        EavQueryField field,
        JpaPath<E, UUID> schemaInstancePath,
        Class<V> javaType,
        String valueAttribute
    ) {
        return createField(
            field,
            javaType,
            new ColumnExpression<>(field, schemaInstancePath, javaType, valueAttribute)
        );
    }

    private static <E, V> QueryField<E, V> createField(
        EavQueryField field,
        Class<V> javaType,
        JpaQueryValueExpression<E, V> expression
    ) {
        String sourceIdentity = field.fieldId() + ":" + field.dataType().name();
        QueryField<E, V> queryField = QueryField.dynamic(
            QueryPath.of(field.key()),
            TypeDescriptor.of(javaType),
            field.nullable(),
            javaType,
            expression,
            sourceIdentity
        ).operators(field.operators().toArray(QueryOperator[]::new));
        return field.sortable() ? queryField.sortable() : queryField;
    }

    /// Reads one typed value column of the field row that belongs to the queried entity.
    private static class ColumnExpression<E, V> implements JpaQueryValueExpression<E, V> {

        private final EavQueryField field;
        private final JpaPath<E, UUID> schemaInstancePath;
        private final Class<V> javaType;
        private final String valueAttribute;

        ColumnExpression(
            EavQueryField field,
            JpaPath<E, UUID> schemaInstancePath,
            Class<V> javaType,
            String valueAttribute
        ) {
            this.field = field;
            this.schemaInstancePath = schemaInstancePath;
            this.javaType = javaType;
            this.valueAttribute = valueAttribute;
        }

        @Override
        public Expression<V> resolve(Root<E> root, CriteriaQuery<?> query, CriteriaBuilder builder) {
            Subquery<V> subquery = query.subquery(this.javaType);
            Root<EavFieldValueEntity> value = subquery.from(EavFieldValueEntity.class);
            Expression<V> selected = value.get(this.valueAttribute).as(this.javaType);
            subquery.select(selected);
            subquery.where(this.ownRow(value, root, builder));
            return subquery;
        }

        @Override
        public Class<V> javaType() {
            return this.javaType;
        }

        final Predicate ownRow(Root<EavFieldValueEntity> value, Root<E> root, CriteriaBuilder builder) {
            return builder.and(
                builder.equal(value.get("id").get("schemaInstanceId"), this.schemaInstancePath.resolve(root)),
                builder.equal(value.get("id").get("fieldId"), this.field.fieldId())
            );
        }
    }

    /// Resolves to the single selection only, so equality never interprets a multiple selection as one value.
    private static final class EnumExpression<E> extends ColumnExpression<E, String> {

        EnumExpression(EavQueryField field, JpaPath<E, UUID> schemaInstancePath) {
            super(field, schemaInstancePath, String.class, "enumValue");
        }

        @Override
        public Predicate isAbsent(Root<E> root, CriteriaQuery<?> query, CriteriaBuilder builder) {
            Subquery<Integer> row = query.subquery(Integer.class);
            Root<EavFieldValueEntity> value = row.from(EavFieldValueEntity.class);
            row.select(builder.literal(1));
            row.where(this.ownRow(value, root, builder));
            return builder.exists(row).not();
        }

        @Override
        public Predicate contains(Root<E> root, CriteriaQuery<?> query, CriteriaBuilder builder, String literal) {
            Subquery<Integer> row = query.subquery(Integer.class);
            Root<EavFieldValueEntity> value = row.from(EavFieldValueEntity.class);
            row.select(builder.literal(1));
            row.where(
                this.ownRow(value, root, builder),
                builder.or(
                    builder.equal(value.get("enumValue"), literal),
                    ((HibernateCriteriaBuilder) builder).collectionContains(value.get("enumValues"), literal)
                )
            );
            return builder.exists(row);
        }
    }
}
