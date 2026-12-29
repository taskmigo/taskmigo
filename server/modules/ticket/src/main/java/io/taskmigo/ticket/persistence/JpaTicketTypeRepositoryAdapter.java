package io.taskmigo.ticket.persistence;

import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.ticket.type.application.TicketTypeRepository;
import io.taskmigo.ticket.type.application.api.TicketTypeException;
import io.taskmigo.ticket.type.domain.TicketType;
import jakarta.persistence.EntityManager;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.stereotype.Repository;

@Repository
class JpaTicketTypeRepositoryAdapter implements TicketTypeRepository {

    private final JpaTicketTypeRepository repository;

    private final EntityManager entityManager;

    JpaTicketTypeRepositoryAdapter(JpaTicketTypeRepository repository, EntityManager entityManager) {
        this.repository = repository;
        this.entityManager = entityManager;
    }

    @Override
    public void save(TicketType ticketType) {
        Optional<TicketTypeEntity> existing = this.repository.findById(ticketType.id());
        if (existing.isEmpty()) {
            try {
                this.entityManager.persist(new TicketTypeEntity(ticketType));
                this.entityManager.flush();
            } catch (ConstraintViolationException exception) {
                if (
                    "23505".equals(exception.getSQLState()) &&
                    "uk_ticket_types_organization_key".equals(exception.getConstraintName())
                ) {
                    throw new TicketTypeException(
                        DomainFailureType.CONFLICT,
                        "Ticket Type key already exists: " + ticketType.key(),
                        exception
                    );
                }
                throw exception;
            }
            return;
        }
        TicketTypeEntity entity = existing.orElseThrow();
        entity.update(ticketType);
        this.repository.save(entity);
    }

    @Override
    public Optional<TicketType> findById(UUID organizationId, UUID id) {
        return this.repository.findByIdAndOrganizationId(id, organizationId).map(TicketTypeEntity::toDomain);
    }

    @Override
    public List<TicketType> findAllById(UUID organizationId, Collection<UUID> ids) {
        return this.repository
            .findAllByOrganizationIdAndIdIn(organizationId, ids)
            .stream()
            .map(TicketTypeEntity::toDomain)
            .toList();
    }

    @Override
    public Optional<TicketType> lockById(UUID organizationId, UUID id) {
        return this.repository.findFirstByIdAndOrganizationId(id, organizationId).map(TicketTypeEntity::toDomain);
    }

    @Override
    public Optional<TicketType> lockForCreation(UUID organizationId, UUID id) {
        return this.repository.findOneByIdAndOrganizationId(id, organizationId).map(TicketTypeEntity::toDomain);
    }

    @Override
    public boolean existsByKey(UUID organizationId, String key) {
        return this.repository.existsByOrganizationIdAndKey(organizationId, key);
    }

    @Override
    public List<TicketType> findAll(UUID organizationId) {
        return this.repository
            .findAllByOrganizationId(organizationId)
            .stream()
            .map(TicketTypeEntity::toDomain)
            .toList();
    }
}
