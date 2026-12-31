package io.taskmigo.organization.application;

import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.OrganizationKey;
import io.taskmigo.organization.model.OrganizationInfo;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Provides read-only Organization identity queries.
@Transactional(readOnly = true)
public class DefaultOrganizationService implements OrganizationService {

    private final OrganizationStore organizations;

    public DefaultOrganizationService(OrganizationStore organizations) {
        this.organizations = organizations;
    }

    @Override
    public Optional<OrganizationInfo> find(UUID id) {
        return this.organizations.find(id).map(DefaultOrganizationService::info);
    }

    @Override
    public Optional<OrganizationInfo> findByKey(String key) {
        return this.organizations.findByKey(OrganizationKey.of(key)).map(DefaultOrganizationService::info);
    }

    @Override
    public List<OrganizationInfo> list() {
        return this.organizations.findAll().stream().map(DefaultOrganizationService::info).toList();
    }

    @Override
    public List<OrganizationInfo> listAmong(Collection<UUID> ids) {
        return this.organizations.findAmong(ids).stream().map(DefaultOrganizationService::info).toList();
    }

    static OrganizationInfo info(Organization organization) {
        return new OrganizationInfo(
            organization.id(),
            organization.key().value(),
            organization.name(),
            organization.parentId(),
            organization.createdAt(),
            organization.archivedAt()
        );
    }
}
