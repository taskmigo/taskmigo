package io.taskmigo.identity.affiliation.persistence;

import io.taskmigo.identity.affiliation.AffiliationType;
import io.taskmigo.organization.model.OwnershipContext;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import jakarta.persistence.metamodel.SingularAttribute;
import java.time.LocalDate;
import java.util.Collection;
import java.util.UUID;
import java.util.function.BiFunction;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.domain.Specification;

/// Selects rows by the memberships and engagements of the User they stand for.
public final class AffiliationSpecifications {

    private AffiliationSpecifications() {}

    /// Selects today's records of these Users of the Organizations themselves and of the Projects.
    static Specification<AffiliationEntity> currentRecords(
        Collection<UUID> organizations,
        Collection<UUID> projects,
        Collection<UUID> users,
        LocalDate today
    ) {
        return (record, _, builder) ->
            builder.and(
                record.get(AffiliationEntity_.userId).in(users),
                builder.or(
                    builder.and(
                        record.get(AffiliationEntity_.organizationId).in(organizations),
                        builder.isNull(record.get(AffiliationEntity_.projectId))
                    ),
                    record.get(AffiliationEntity_.projectId).in(projects)
                ),
                during(record, builder, today)
            );
    }

    private static Predicate during(Path<AffiliationEntity> record, CriteriaBuilder builder, LocalDate today) {
        return builder.and(
            builder.lessThanOrEqualTo(record.get(AffiliationEntity_.startDate), today),
            builder.or(
                builder.isNull(record.get(AffiliationEntity_.endDate)),
                builder.greaterThanOrEqualTo(record.get(AffiliationEntity_.endDate), today)
            )
        );
    }

    /// Selects the Users who today have a record of one of the Organizations itself, of the given type when one is
    /// named.
    public static <E> Specification<E> currentIn(
        Collection<UUID> organizations,
        @Nullable AffiliationType type,
        LocalDate today,
        SingularAttribute<? super E, UUID> userId
    ) {
        return current(today, userId, (record, builder) -> {
            Predicate own = builder.and(
                record.get(AffiliationEntity_.organizationId).in(organizations),
                builder.isNull(record.get(AffiliationEntity_.projectId))
            );
            return type == null ? own : builder.and(own, builder.equal(record.get(AffiliationEntity_.type), type));
        });
    }

    /// Selects the Users who today are members of one of the Projects.
    public static <E> Specification<E> currentInProjects(
        Collection<UUID> projects,
        LocalDate today,
        SingularAttribute<? super E, UUID> userId
    ) {
        return current(today, userId, (record, _) -> record.get(AffiliationEntity_.projectId).in(projects));
    }

    private static <E> Specification<E> current(
        LocalDate today,
        SingularAttribute<? super E, UUID> userId,
        BiFunction<Root<AffiliationEntity>, CriteriaBuilder, Predicate> where
    ) {
        return (root, query, builder) -> {
            Subquery<UUID> records = query.subquery(UUID.class);
            Root<AffiliationEntity> record = records.from(AffiliationEntity.class);
            records
                .select(record.get(AffiliationEntity_.userId))
                .where(
                    where.apply(record, builder),
                    during(record, builder, today),
                    builder.equal(record.get(AffiliationEntity_.userId), root.get(userId))
                );
            return builder.exists(records);
        };
    }

    /// Selects the Users who have a record of the Organization itself, or of one Project of it.
    public static <E> Specification<E> recordedIn(OwnershipContext owner, SingularAttribute<? super E, UUID> userId) {
        return (root, query, builder) -> {
            Subquery<UUID> records = query.subquery(UUID.class);
            Root<AffiliationEntity> record = records.from(AffiliationEntity.class);
            records
                .select(record.get(AffiliationEntity_.userId))
                .where(
                    builder.equal(record.get(AffiliationEntity_.organizationId), owner.organizationId()),
                    owner.projectId() == null
                        ? builder.isNull(record.get(AffiliationEntity_.projectId))
                        : builder.equal(record.get(AffiliationEntity_.projectId), owner.projectId()),
                    builder.equal(record.get(AffiliationEntity_.userId), root.get(userId))
                );
            return builder.exists(records);
        };
    }
}
