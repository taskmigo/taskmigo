package io.taskmigo.identity.affiliation.persistence;

import io.taskmigo.identity.affiliation.application.AffiliationRepository;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.organization.model.OwnershipContext;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/// Stores memberships and engagements with JPA.
@Repository
class JpaAffiliations implements AffiliationRepository {

    private final JpaAffiliationRepository records;

    JpaAffiliations(JpaAffiliationRepository records) {
        this.records = records;
    }

    @Override
    public List<Affiliation> current(
        Collection<UUID> organizationIds,
        Collection<UUID> projectIds,
        Collection<UUID> userIds,
        LocalDate today
    ) {
        return userIds.isEmpty()
            ? List.of()
            : domain(
                  this.records.findAll(
                      AffiliationSpecifications.currentRecords(organizationIds, projectIds, userIds, today)
                  )
              );
    }

    @Override
    public List<Affiliation> of(OwnershipContext owner, Collection<UUID> userIds) {
        return userIds.isEmpty()
            ? List.of()
            : domain(
                  this.records.findAllByOrganizationIdAndProjectIdAndUserIdIn(
                      owner.organizationId(),
                      owner.projectId(),
                      userIds
                  )
              );
    }

    @Override
    public List<Affiliation> of(OwnershipContext owner, UUID userId) {
        return domain(
            this.records.findAllByOrganizationIdAndProjectIdAndUserId(owner.organizationId(), owner.projectId(), userId)
        );
    }

    @Override
    public List<Affiliation> ofUser(UUID userId) {
        return domain(this.records.findAllByUserId(userId));
    }

    @Override
    public Optional<Affiliation> find(OwnershipContext owner, UUID userId, UUID id) {
        return this.records
            .findByIdAndOrganizationIdAndProjectIdAndUserId(id, owner.organizationId(), owner.projectId(), userId)
            .map(AffiliationEntity::toDomain);
    }

    @Override
    public Affiliation add(Affiliation affiliation) {
        return this.records.saveAndFlush(new AffiliationEntity(affiliation, Clock.systemUTC().instant())).toDomain();
    }

    @Override
    public Affiliation update(Affiliation affiliation) {
        AffiliationEntity record = this.records.getReferenceById(affiliation.id());
        record.during(affiliation.period());
        this.records.flush();
        return record.toDomain();
    }

    @Override
    public void delete(UUID id) {
        this.records.deleteById(id);
        this.records.flush();
    }

    private static List<Affiliation> domain(List<AffiliationEntity> entities) {
        return entities.stream().map(AffiliationEntity::toDomain).toList();
    }
}
