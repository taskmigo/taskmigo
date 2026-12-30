package io.taskmigo.organization.application;

import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.organization.model.OwnershipContext;
import java.util.UUID;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Checks owners of work against the stored Organizations.
///
/// The default Organization always exists and is never archived, so work in it needs no query.
@Transactional(readOnly = true)
public class DefaultWorkOwnershipService implements WorkOwnershipService {

    private final OrganizationStore organizations;
    private final ProjectStore projects;

    public DefaultWorkOwnershipService(OrganizationStore organizations, ProjectStore projects) {
        this.organizations = organizations;
        this.projects = projects;
    }

    @Override
    public boolean isWritable(OwnershipContext owner) {
        return (
            owner.organizationId().equals(DefaultOrganization.ID) ||
            this.organizations.find(owner.organizationId()).filter(Organization::active).isPresent()
        );
    }

    @Transactional(propagation = Propagation.MANDATORY)
    @Override
    public void requireWritable(OwnershipContext owner) {
        if (owner.projectOwned()) {
            throw new IllegalStateException("Projects do not own work yet");
        }
        if (owner.organizationId().equals(DefaultOrganization.ID)) {
            return;
        }
        Organization organization = this.organizations
            .lockForWork(owner.organizationId())
            .orElseThrow(OrganizationException::unknown);
        if (!organization.active()) {
            throw new OrganizationException(DomainFailureType.CONFLICT, "The Organization is archived");
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    @Override
    public void requireProjectChangeable(UUID organizationId, UUID projectId) {
        this.requireWritable(OwnershipContext.organization(organizationId));
        Project project = this.projects
            .lockForWork(organizationId, projectId)
            .orElseThrow(OrganizationException::unknownProject);
        if (!project.active()) {
            throw new OrganizationException(DomainFailureType.CONFLICT, "The Project is archived");
        }
    }
}
