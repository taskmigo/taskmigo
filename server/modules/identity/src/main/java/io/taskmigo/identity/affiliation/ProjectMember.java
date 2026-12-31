package io.taskmigo.identity.affiliation;

import java.util.List;
import java.util.UUID;

/// A person as one Project knows them.
///
/// @param person the person with their memberships of the Project
/// @param representations the newest start first
public record ProjectMember(OrganizationPerson person, List<RepresentationInfo> representations) {
    public ProjectMember {
        representations = List.copyOf(representations);
    }

    /// Returns the Organizations that the person represents today.
    public List<UUID> represented() {
        return this.representations
            .stream()
            .filter(representation -> representation.state() == AffiliationState.CURRENT)
            .map(RepresentationInfo::organizationId)
            .distinct()
            .toList();
    }
}
