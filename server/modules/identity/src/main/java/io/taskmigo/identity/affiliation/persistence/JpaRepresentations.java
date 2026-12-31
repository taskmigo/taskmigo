package io.taskmigo.identity.affiliation.persistence;

import io.taskmigo.identity.affiliation.application.RepresentationRepository;
import io.taskmigo.identity.affiliation.domain.Representation;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.stereotype.Repository;

/// Stores representations with JPA.
@Repository
class JpaRepresentations implements RepresentationRepository {

    private final JpaRepresentationRepository records;

    JpaRepresentations(JpaRepresentationRepository records) {
        this.records = records;
    }

    @Override
    public List<Representation> of(UUID projectId, Collection<UUID> userIds) {
        return userIds.isEmpty() ? List.of() : domain(this.records.findAllByProjectIdAndUserIdIn(projectId, userIds));
    }

    @Override
    public List<Representation> among(Collection<UUID> projectIds, Collection<UUID> userIds) {
        return projectIds.isEmpty() || userIds.isEmpty()
            ? List.of()
            : domain(this.records.findAllByProjectIdInAndUserIdIn(projectIds, userIds));
    }

    @Override
    public List<Representation> of(UUID projectId, UUID userId) {
        return domain(this.records.findAllByProjectIdAndUserId(projectId, userId));
    }

    @Override
    public List<Representation> ofUser(UUID userId) {
        return domain(this.records.findAllByUserId(userId));
    }

    @Override
    public List<UUID> usersRepresenting(UUID projectId, UUID organizationId, LocalDate after) {
        return Stream.concat(
            this.records.findUsersByProjectIdAndOrganizationIdAndEndDateIsNull(projectId, organizationId).stream(),
            this.records.findUsersByProjectIdAndOrganizationIdAndEndDateAfter(projectId, organizationId, after).stream()
        )
            .map(JpaRepresentationRepository.RepresentedUser::getUserId)
            .distinct()
            .toList();
    }

    @Override
    public List<Representation> naming(UUID projectId, UUID organizationId, LocalDate after) {
        return Stream.concat(
            this.records.findAllByProjectIdAndOrganizationIdAndEndDateIsNull(projectId, organizationId).stream(),
            this.records.findAllByProjectIdAndOrganizationIdAndEndDateAfter(projectId, organizationId, after).stream()
        )
            .map(RepresentationEntity::toDomain)
            .toList();
    }

    @Override
    public Optional<Representation> find(UUID projectId, UUID userId, UUID id) {
        return this.records.findByIdAndProjectIdAndUserId(id, projectId, userId).map(RepresentationEntity::toDomain);
    }

    @Override
    public Representation add(Representation representation) {
        return this.records
            .saveAndFlush(new RepresentationEntity(representation, Clock.systemUTC().instant()))
            .toDomain();
    }

    @Override
    public Representation update(Representation representation) {
        RepresentationEntity record = this.records.getReferenceById(representation.id());
        record.during(representation.period());
        this.records.flush();
        return record.toDomain();
    }

    @Override
    public void delete(UUID id) {
        this.records.deleteById(id);
        this.records.flush();
    }

    private static List<Representation> domain(List<RepresentationEntity> entities) {
        return entities.stream().map(RepresentationEntity::toDomain).toList();
    }
}
