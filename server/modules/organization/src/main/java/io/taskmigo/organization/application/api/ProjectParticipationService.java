package io.taskmigo.organization.application.api;

import io.taskmigo.organization.model.ProjectInvitation;
import io.taskmigo.organization.model.ProjectRole;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Invites Organizations to Projects and ends their participation.
///
/// Every operation is made by one Organization, which must be active, and the caller has checked that the User may manage
/// the Projects of it. Every change is audited on the Project in the same transaction. A refused change fails with an
/// `OrganizationException` and changes nothing. Nothing here gives, changes or removes access or membership.
public interface ProjectParticipationService {
    /// Returns the open invitations that the owners of the Project sent.
    List<ProjectInvitation> invitationsOfProject(UUID organizationId, UUID projectId);

    /// Returns the open invitations of the Organization.
    List<ProjectInvitation> invitationsOfOrganization(UUID organizationId);

    /// Returns the identity of the Organization with this key, for the caller to decide what the User may do there
    /// before it invites. A key that cannot exist has none.
    Optional<UUID> organizationWithKey(@Nullable String key);

    /// Invites the Organization with the given key to a Project that the acting one owns.
    ///
    /// The caller decides beforehand whether the User may also answer for the invited Organization, because that
    /// decision needs a database connection of its own and must not be made while this change holds one.
    ///
    /// @param answersFor the Organization that the User may answer for, which then takes part at once; or null
    void invite(
        UUID organizationId,
        UUID projectId,
        @Nullable String invitedKey,
        ProjectRole role,
        @Nullable UUID answersFor
    );

    void withdraw(UUID organizationId, UUID projectId, UUID invitationId);

    void accept(UUID organizationId, UUID invitationId);

    void decline(UUID organizationId, UUID invitationId);

    /// Makes the acting owner a contributor.
    void becomeContributor(UUID organizationId, UUID projectId);

    /// Ends the participation of an Organization: the acting one, or a contributor of a Project that the acting one owns.
    void end(UUID organizationId, UUID projectId, UUID endedOrganizationId);
}
