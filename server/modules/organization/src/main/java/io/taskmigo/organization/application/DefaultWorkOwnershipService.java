package io.taskmigo.organization.application;

import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.organization.model.ProjectOrganizations;
import java.util.UUID;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Checks owners of work against the stored Organizations.
///
/// The default Organization always exists and is never archived, so work in it needs no query. A Project accepts
/// changes while it is active and at least one Organization that owns it is.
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
        UUID projectId = owner.projectId();
        if (projectId == null) {
            return this.isActive(owner.organizationId());
        }
        return this.projects
            .findById(projectId)
            .filter(project -> this.projects.organizations(projectId).acceptsChanges(project.active(), this::isActive))
            .isPresent();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    @Override
    public void requireWritable(OwnershipContext owner) {
        UUID projectId = owner.projectId();
        if (projectId == null) {
            this.requireActiveOrganization(owner.organizationId());
        } else {
            this.requireProjectChangeable(owner.organizationId(), projectId);
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    @Override
    public void requireProjectChangeable(UUID organizationId, UUID projectId) {
        // The Project first, so that its owners stay the same. Archiving an Organization locks no Project, so the two
        // never wait for each other in a circle.
        Project project = this.projects
            .lockForWork(organizationId, projectId)
            .orElseThrow(OrganizationException::unknownProject);
        if (!project.active()) {
            throw new OrganizationException(DomainFailureType.CONFLICT, "The Project is archived");
        }
        ProjectOrganizations taking = this.projects.organizations(projectId);
        if (taking.owners().contains(DefaultOrganization.ID)) {
            return;
        }
        // One active owner is enough. Its lock keeps it from being archived until this transaction ends.
        boolean accepts = taking.acceptsChanges(project.active(), owner ->
            this.organizations.lockForWork(owner).filter(Organization::active).isPresent()
        );
        if (!accepts) {
            throw new OrganizationException(
                DomainFailureType.CONFLICT,
                "Every Organization that owns the Project is archived"
            );
        }
    }

    private boolean isActive(UUID organizationId) {
        return (
            organizationId.equals(DefaultOrganization.ID) ||
            this.organizations.find(organizationId).filter(Organization::active).isPresent()
        );
    }

    private void requireActiveOrganization(UUID organizationId) {
        if (organizationId.equals(DefaultOrganization.ID)) {
            return;
        }
        Organization organization = this.organizations
            .lockForWork(organizationId)
            .orElseThrow(OrganizationException::unknown);
        if (!organization.active()) {
            throw new OrganizationException(DomainFailureType.CONFLICT, "The Organization is archived");
        }
    }
}
