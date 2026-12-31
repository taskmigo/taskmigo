package io.taskmigo.identity.affiliation.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.AffiliationInfo;
import io.taskmigo.identity.affiliation.ProjectMember;
import io.taskmigo.identity.affiliation.RepresentationInfo;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.query.ListQuerySpec;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Reads and records the members of a Project. Every operation takes a Project as its access scope.
///
/// A membership gives no access, and access gives no membership. A change needs the Project and one Organization that
/// owns it to be active.
public interface ProjectMembershipService {
    /// Lists the people who have a membership record in the Project.
    OffsetPage<ProjectMember> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    );

    /// Reads a person with their memberships.
    ///
    /// Somebody without a record in the Project is opened only for a caller who could add them there.
    ///
    /// @param listing whom the caller may see in the list of all Users, or null when they may not list it
    /// @param finding whom the caller may find by username, or null when they may not find anybody
    ProjectMember read(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable ObjectAuthorizationPredicate<UserInfo> listing,
        @Nullable ObjectAuthorizationPredicate<UserInfo> finding
    );

    /// Finds the active User with exactly this username.
    UserInfo lookup(AccessScope accessScope, String username, ObjectAuthorizationPredicate<UserInfo> authorization);

    AffiliationInfo add(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        LocalDate startDate,
        @Nullable LocalDate endDate
    );

    /// Changes the days of a membership that still has the given version.
    AffiliationInfo change(
        AccessScope accessScope,
        UUID userId,
        UUID membershipId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        long version
    );

    /// Removes a membership that has not started, and its representations.
    void remove(
        AccessScope accessScope,
        UUID userId,
        UUID membershipId,
        ObjectAuthorizationPredicate<UserInfo> authorization
    );

    /// Records that a member represents an Organization that takes part in the Project. It gives no access.
    RepresentationInfo addRepresentation(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        UUID organizationId,
        LocalDate startDate,
        @Nullable LocalDate endDate
    );

    /// Changes the days of a representation that still has the given version.
    RepresentationInfo changeRepresentation(
        AccessScope accessScope,
        UUID userId,
        UUID representationId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        long version
    );

    /// Removes a representation that has not started.
    void removeRepresentation(
        AccessScope accessScope,
        UUID userId,
        UUID representationId,
        ObjectAuthorizationPredicate<UserInfo> authorization
    );
}
