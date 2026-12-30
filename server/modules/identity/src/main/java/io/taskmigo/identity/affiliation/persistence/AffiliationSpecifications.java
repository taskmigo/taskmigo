package io.taskmigo.identity.affiliation.persistence;

import io.taskmigo.organization.model.OwnershipContext;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import jakarta.persistence.metamodel.SingularAttribute;
import java.util.UUID;
import org.springframework.data.jpa.domain.Specification;

/// Selects rows by the memberships and engagements of the User they stand for.
public final class AffiliationSpecifications {

    private AffiliationSpecifications() {}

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
