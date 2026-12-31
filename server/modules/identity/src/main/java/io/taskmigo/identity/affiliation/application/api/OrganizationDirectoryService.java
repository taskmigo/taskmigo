package io.taskmigo.identity.affiliation.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.DirectoryPerson;
import io.taskmigo.identity.affiliation.RelationshipType;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.organization.model.OwnershipContext;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Puts the people of several Organizations and Projects together. It decides no access: the caller names only the
/// sources that may be read, with whom each of them shows.
public interface OrganizationDirectoryService {
    /// @param rootId the Organization of the directory, whose own records make a person direct
    OffsetPage<DirectoryPerson> people(
        UUID rootId,
        List<OrganizationSource> organizations,
        List<ProjectSource> projects,
        Filter filter,
        int page,
        int perPage
    );

    /// An Organization whose memberships and engagements may be read.
    record OrganizationSource(UUID organizationId, ObjectAuthorizationPredicate<UserInfo> visible) {}

    /// A Project whose members may be read.
    ///
    /// @param through the sources that take part in it
    record ProjectSource(OwnershipContext owner, Set<UUID> through, ObjectAuthorizationPredicate<UserInfo> visible) {
        public ProjectSource {
            through = Set.copyOf(through);
        }
    }

    /// @param search part of a name or username, or null
    /// @param organizationId keeps people with a relationship seen through this source, or null
    /// @param relationship keeps people with a relationship of this type, or null
    record Filter(@Nullable String search, @Nullable UUID organizationId, @Nullable RelationshipType relationship) {}
}
