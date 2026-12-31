package io.taskmigo.organization.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.ProjectManagementService;
import io.taskmigo.organization.application.api.ProjectParticipationListener;
import io.taskmigo.organization.application.api.ProjectParticipationService;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.OrganizationKey;
import io.taskmigo.organization.domain.OrganizationRuleViolation;
import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.organization.model.ProjectInvitation;
import io.taskmigo.organization.model.ProjectOrganizations;
import io.taskmigo.organization.model.ProjectRole;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Changes who takes part in a Project.
///
/// Every change keeps the acting Organization from being archived, then locks the Project, so that changes of one Project
/// are made one after another and wait for work that is being saved in it.
@Transactional
public class DefaultProjectParticipationService implements ProjectParticipationService {

    private final ProjectStore projects;
    private final OrganizationStore organizations;
    private final WorkOwnershipService ownership;
    private final AuditRecorder audits;
    private final List<ProjectParticipationListener> listeners;
    private final Clock clock;

    public DefaultProjectParticipationService(
        ProjectStore projects,
        OrganizationStore organizations,
        WorkOwnershipService ownership,
        AuditRecorder audits,
        List<ProjectParticipationListener> listeners,
        Clock clock
    ) {
        this.projects = projects;
        this.organizations = organizations;
        this.ownership = ownership;
        this.audits = audits;
        this.listeners = listeners;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    @Override
    public List<ProjectInvitation> invitationsOfProject(UUID organizationId, UUID projectId) {
        boolean owner = this.projects.organizations(projectId).owners().contains(organizationId);
        return owner ? this.projects.invitationsOfProject(projectId) : List.of();
    }

    @Transactional(readOnly = true)
    @Override
    public List<ProjectInvitation> invitationsOfOrganization(UUID organizationId) {
        return this.projects.invitationsOfOrganization(organizationId);
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<UUID> organizationWithKey(@Nullable String key) {
        try {
            return this.organizations.idOf(OrganizationKey.of(key));
        } catch (OrganizationRuleViolation violation) {
            return Optional.empty();
        }
    }

    @Override
    public void invite(
        UUID organizationId,
        UUID projectId,
        @Nullable String invitedKey,
        ProjectRole role,
        @Nullable UUID answersFor
    ) {
        this.requireActing(organizationId);
        Project project = this.lock(projectId);
        ProjectOrganizations taking = this.projects.organizations(projectId);
        // Before the key is looked at, so that only an owner learns whether it names an Organization.
        this.requireOwner(taking, organizationId);
        requireActive(project);
        UUID invitedId = this.organizations.idOf(key(invitedKey)).orElseThrow(OrganizationException::unknown);
        // Locked before anything else reads it, so that it is judged as it is now and cannot be archived meanwhile.
        // The default Organization is never archived and takes no lock.
        Organization invited = (
            DefaultOrganization.ID.equals(invitedId)
                ? this.organizations.find(invitedId)
                : this.organizations.lockForWork(invitedId)
        )
            .filter(Organization::active)
            .orElseThrow(OrganizationException::unknown);
        boolean atOnce = invited.id().equals(answersFor);
        ProjectRole current = taking.role(invited.id()).orElse(null);
        if (current == ProjectRole.OWNER) {
            throw conflict("The Organization owns the Project already");
        }
        if (current == role) {
            throw conflict("The Organization has this role already");
        }
        List<ProjectInvitation> open = this.projects
            .invitationsOfProject(projectId)
            .stream()
            .filter(invitation -> invitation.organizationId().equals(invited.id()))
            .toList();
        if (atOnce) {
            open.forEach(this.projects::deleteInvitation);
            this.join(project, invited, role, current);
            this.record(projectId, invited.id(), "ADDED", current, role);
            return;
        }
        if (!open.isEmpty()) {
            throw conflict("The Organization has an open invitation already");
        }
        ProjectInvitation invitation = new ProjectInvitation(
            UUID.randomUUID(),
            projectId,
            invited.id(),
            role,
            organizationId,
            this.clock.instant().truncatedTo(ChronoUnit.MILLIS)
        );
        this.projects.insertInvitation(invitation);
        this.record(projectId, invited.id(), "INVITED", current, role);
    }

    @Override
    public void withdraw(UUID organizationId, UUID projectId, UUID invitationId) {
        this.requireActing(organizationId);
        this.lock(projectId);
        this.requireOwner(this.projects.organizations(projectId), organizationId);
        ProjectInvitation invitation = this.projects
            .invitation(invitationId)
            .filter(found -> found.projectId().equals(projectId))
            .orElseThrow(DefaultProjectParticipationService::unknownInvitation);
        this.projects.deleteInvitation(invitation);
        this.record(projectId, invitation.organizationId(), "WITHDRAWN", null, null);
    }

    @Override
    public void accept(UUID organizationId, UUID invitationId) {
        this.requireActing(organizationId);
        ProjectInvitation found = this.invitationFor(organizationId, invitationId);
        Project project = this.lock(found.projectId());
        // Read again under the lock, because it can have been answered or withdrawn meanwhile.
        ProjectInvitation invitation = this.invitationFor(organizationId, invitationId);
        this.ownership.requireWritable(OwnershipContext.project(project.organizationId(), project.id()));
        Organization invited = this.organizations.find(organizationId).orElseThrow(OrganizationException::unknown);
        ProjectRole current = this.projects.organizations(project.id()).role(organizationId).orElse(null);
        this.join(project, invited, invitation.role(), current);
        this.projects.deleteInvitation(invitation);
        this.record(project.id(), organizationId, "ACCEPTED", current, invitation.role());
    }

    @Override
    public void decline(UUID organizationId, UUID invitationId) {
        this.requireActing(organizationId);
        ProjectInvitation found = this.invitationFor(organizationId, invitationId);
        this.lock(found.projectId());
        ProjectInvitation invitation = this.invitationFor(organizationId, invitationId);
        this.projects.deleteInvitation(invitation);
        this.record(invitation.projectId(), organizationId, "DECLINED", null, null);
    }

    @Override
    public void becomeContributor(UUID organizationId, UUID projectId) {
        this.requireActing(organizationId);
        Project project = this.lock(projectId);
        ProjectOrganizations taking = this.projects.organizations(projectId);
        this.requireOwner(taking, organizationId);
        requireActive(project);
        this.requireAnotherOwner(taking, organizationId);
        this.projects.changeRole(projectId, organizationId, ProjectRole.CONTRIBUTOR);
        this.endInvitationsSentBy(projectId, organizationId);
        this.record(projectId, organizationId, "ROLE_CHANGED", ProjectRole.OWNER, ProjectRole.CONTRIBUTOR);
    }

    @Override
    public void end(UUID organizationId, UUID projectId, UUID endedOrganizationId) {
        this.requireActing(organizationId);
        Project project = this.lock(projectId);
        ProjectOrganizations taking = this.projects.organizations(projectId);
        ProjectRole acting = taking.role(organizationId).orElseThrow(OrganizationException::unknownProject);
        boolean leaves = organizationId.equals(endedOrganizationId);
        ProjectRole ended = taking
            .role(endedOrganizationId)
            .orElseThrow(() -> conflict("The Organization takes no part in the Project"));
        if (leaves) {
            if (ended == ProjectRole.OWNER) {
                this.requireAnotherOwner(taking, organizationId);
            }
        } else {
            if (acting != ProjectRole.OWNER) {
                throw conflict("Only an Organization that owns the Project can remove another one");
            }
            if (ended == ProjectRole.OWNER) {
                throw conflict("Only an owner itself can end its participation");
            }
            requireActive(project);
        }
        this.projects.remove(projectId, endedOrganizationId);
        this.endInvitationsSentBy(projectId, endedOrganizationId);
        this.projects
            .invitationsOfProject(projectId)
            .stream()
            .filter(invitation -> invitation.organizationId().equals(endedOrganizationId))
            .forEach(this.projects::deleteInvitation);
        this.listeners.forEach(listener -> listener.participationEnded(projectId, endedOrganizationId));
        this.record(projectId, endedOrganizationId, leaves ? "LEFT" : "REMOVED", ended, null);
    }

    private void join(Project project, Organization organization, ProjectRole role, @Nullable ProjectRole current) {
        if (current == null) {
            this.projects.add(project, organization.id(), role);
        } else {
            this.projects.changeRole(project.id(), organization.id(), role);
        }
    }

    private void requireActing(UUID organizationId) {
        this.ownership.requireWritable(OwnershipContext.organization(organizationId));
    }

    private Project lock(UUID projectId) {
        return this.projects.lockForChange(projectId).orElseThrow(OrganizationException::unknownProject);
    }

    private void requireOwner(ProjectOrganizations taking, UUID organizationId) {
        ProjectRole role = taking.role(organizationId).orElseThrow(OrganizationException::unknownProject);
        if (role != ProjectRole.OWNER) {
            throw conflict("Only an Organization that owns the Project can do this");
        }
    }

    /// Another owner that is not archived must stay. Its lock keeps it so until this transaction ends.
    private void requireAnotherOwner(ProjectOrganizations taking, UUID organizationId) {
        boolean kept = taking.keepsAnOwnerWithout(
            organizationId,
            owner ->
                owner.equals(DefaultOrganization.ID) ||
                this.organizations.lockForWork(owner).filter(Organization::active).isPresent()
        );
        if (!kept) {
            throw conflict("Another owner that is not archived is needed first");
        }
    }

    private void endInvitationsSentBy(UUID projectId, UUID organizationId) {
        this.projects
            .invitationsOfProject(projectId)
            .stream()
            .filter(invitation -> invitation.invitedByOrganizationId().equals(organizationId))
            .forEach(this.projects::deleteInvitation);
    }

    private ProjectInvitation invitationFor(UUID organizationId, UUID invitationId) {
        return this.projects
            .invitation(invitationId)
            .filter(invitation -> invitation.organizationId().equals(organizationId))
            .orElseThrow(DefaultProjectParticipationService::unknownInvitation);
    }

    private void record(
        UUID projectId,
        UUID organizationId,
        String action,
        @Nullable ProjectRole before,
        @Nullable ProjectRole after
    ) {
        String organization = this.organizations
            .find(organizationId)
            .map(found -> found.key().value())
            .orElseThrow(OrganizationException::unknown);
        this.audits.record(ProjectManagementService.AUDIT_ENTITY_TYPE, projectId, AuditOperation.UPDATE, () ->
            AuditChanges.builder()
                .changed("organization", null, organization)
                .changed("participation", null, action)
                .changed("role", name(before), name(after))
                .build()
        );
    }

    private static @Nullable String name(@Nullable ProjectRole role) {
        return role == null ? null : role.name();
    }

    private static void requireActive(Project project) {
        if (!project.active()) {
            throw conflict("The Project is archived");
        }
    }

    private static OrganizationKey key(@Nullable String value) {
        try {
            return OrganizationKey.of(value);
        } catch (OrganizationRuleViolation violation) {
            // A key that cannot exist reads as one that does not.
            throw OrganizationException.unknown();
        }
    }

    private static OrganizationException conflict(String message) {
        return new OrganizationException(DomainFailureType.CONFLICT, message);
    }

    private static OrganizationException unknownInvitation() {
        return new OrganizationException(DomainFailureType.NOT_FOUND, "Unknown invitation");
    }
}
