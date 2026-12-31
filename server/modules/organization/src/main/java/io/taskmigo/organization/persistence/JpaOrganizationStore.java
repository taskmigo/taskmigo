package io.taskmigo.organization.persistence;

import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.OrganizationStore;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.OrganizationHierarchy;
import io.taskmigo.organization.domain.OrganizationKey;
import io.taskmigo.organization.model.DefaultOrganization;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.stereotype.Repository;

/// Adapts Organization aggregate storage to Spring Data JPA.
@Repository
public class JpaOrganizationStore implements OrganizationStore {

    private static final String UNIQUE_VIOLATION = "23505";

    private final JpaOrganizationRepository organizations;
    private final EntityManager entityManager;

    JpaOrganizationStore(JpaOrganizationRepository organizations, EntityManager entityManager) {
        this.organizations = organizations;
        this.entityManager = entityManager;
    }

    @Override
    public Optional<Organization> find(UUID id) {
        return this.organizations.findById(id).map(OrganizationEntity::toDomain);
    }

    @Override
    public Optional<Organization> findByKey(OrganizationKey key) {
        return this.organizations.findByKey(key.value()).map(OrganizationEntity::toDomain);
    }

    @Override
    public Optional<UUID> idOf(OrganizationKey key) {
        return this.organizations.findIdentityByKey(key.value()).map(JpaOrganizationRepository.Identity::getId);
    }

    @Override
    public List<Organization> findAll() {
        return this.organizations.findAllByOrderByKey().stream().map(OrganizationEntity::toDomain).toList();
    }

    @Override
    public List<Organization> findAmong(Collection<UUID> ids) {
        return this.organizations.findAllById(ids).stream().map(OrganizationEntity::toDomain).toList();
    }

    /// The row of the default Organization, which always exists, stands for the whole hierarchy. Work in it takes no
    /// lock on that row, so people who work are not held up. The other rows are read only after the wait.
    @Override
    public OrganizationHierarchy lockHierarchy() {
        Objects.requireNonNull(
            this.entityManager.find(OrganizationEntity.class, DefaultOrganization.ID, LockModeType.PESSIMISTIC_WRITE),
            "The default Organization does not exist"
        );
        return new OrganizationHierarchy(this.findAll());
    }

    @Override
    public Optional<Organization> lockForWork(UUID id) {
        return this.organizations.findFirstById(id).map(OrganizationEntity::toDomain);
    }

    @Override
    public Organization insert(Organization organization) {
        try {
            this.entityManager.persist(new OrganizationEntity(organization));
            this.entityManager.flush();
            return organization;
        } catch (ConstraintViolationException exception) {
            if (UNIQUE_VIOLATION.equals(exception.getSQLState())) {
                throw new OrganizationException(
                    DomainFailureType.CONFLICT,
                    "Organization key already exists: " + organization.key().value(),
                    exception
                );
            }
            throw exception;
        }
    }

    @Override
    public void update(Organization organization) {
        this.organizations.findById(organization.id()).orElseThrow().update(organization);
        this.entityManager.flush();
    }
}
