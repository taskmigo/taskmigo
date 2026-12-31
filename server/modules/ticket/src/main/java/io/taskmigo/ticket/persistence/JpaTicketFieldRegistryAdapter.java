package io.taskmigo.ticket.persistence;

import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.ticket.field.application.TicketFieldRegistry;
import io.taskmigo.ticket.field.application.api.TicketFieldException;
import jakarta.persistence.EntityManager;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.stereotype.Repository;

@Repository
class JpaTicketFieldRegistryAdapter implements TicketFieldRegistry {

    private final JpaTicketFieldIdentityRepository repository;
    private final EntityManager entityManager;

    JpaTicketFieldRegistryAdapter(JpaTicketFieldIdentityRepository repository, EntityManager entityManager) {
        this.repository = repository;
        this.entityManager = entityManager;
    }

    @Override
    public Optional<Entry> findByKey(UUID ownerId, String key) {
        return this.repository.findByOwnerIdAndKey(ownerId, key).map(TicketFieldIdentityEntity::toEntry);
    }

    @Override
    public Optional<Entry> findById(UUID ownerId, UUID id) {
        return this.repository.findByIdAndOwnerId(id, ownerId).map(TicketFieldIdentityEntity::toEntry);
    }

    @Override
    public List<Entry> findAll(UUID ownerId) {
        return this.repository.findAllByOwnerId(ownerId).stream().map(TicketFieldIdentityEntity::toEntry).toList();
    }

    @Override
    public Map<UUID, List<Entry>> findAllOfOwners(Collection<UUID> ownerIds) {
        return this.repository
            .findAllByOwnerIdIn(ownerIds)
            .stream()
            .map(TicketFieldIdentityEntity::toEntry)
            .collect(Collectors.groupingBy(entry -> entry.owner().ownerId()));
    }

    @Override
    public Set<String> findOrganizationKeys() {
        return this.repository
            .findDistinctByProjectIdIsNull()
            .stream()
            .map(JpaTicketFieldIdentityRepository.FieldKey::getKey)
            .collect(Collectors.toSet());
    }

    @Override
    public Set<String> findProjectKeys() {
        return this.repository
            .findDistinctByProjectIdIsNotNull()
            .stream()
            .map(JpaTicketFieldIdentityRepository.FieldKey::getKey)
            .collect(Collectors.toSet());
    }

    @Override
    public Optional<Entry> lockById(UUID ownerId, UUID id) {
        return this.repository.findFirstByIdAndOwnerId(id, ownerId).map(TicketFieldIdentityEntity::toEntry);
    }

    @Override
    public void insert(Entry entry) {
        try {
            this.entityManager.persist(new TicketFieldIdentityEntity(entry));
            this.entityManager.flush();
        } catch (ConstraintViolationException exception) {
            if ("23505".equals(exception.getSQLState())) {
                throw new TicketFieldException(
                    DomainFailureType.CONFLICT,
                    "Ticket field key already exists: " + entry.key(),
                    exception
                );
            }
            throw exception;
        }
    }

    @Override
    public void update(Entry entry) {
        TicketFieldIdentityEntity entity = this.repository
            .findById(entry.id())
            .orElseThrow(() -> new IllegalArgumentException("Unknown Ticket field: " + entry.id()));
        entity.update(entry);
    }
}
