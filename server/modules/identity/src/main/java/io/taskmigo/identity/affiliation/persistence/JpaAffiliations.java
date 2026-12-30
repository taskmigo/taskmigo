package io.taskmigo.identity.affiliation.persistence;

import io.taskmigo.identity.affiliation.application.AffiliationRepository;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import java.time.Clock;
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
    public List<Affiliation> of(UUID organizationId, Collection<UUID> userIds) {
        return userIds.isEmpty()
            ? List.of()
            : domain(this.records.findAllByOrganizationIdAndUserIdIn(organizationId, userIds));
    }

    @Override
    public List<Affiliation> of(UUID organizationId, UUID userId) {
        return domain(this.records.findAllByOrganizationIdAndUserId(organizationId, userId));
    }

    @Override
    public List<Affiliation> ofUser(UUID userId) {
        return domain(this.records.findAllByUserId(userId));
    }

    @Override
    public Optional<Affiliation> find(UUID organizationId, UUID userId, UUID id) {
        return this.records
            .findByIdAndOrganizationIdAndUserId(id, organizationId, userId)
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
