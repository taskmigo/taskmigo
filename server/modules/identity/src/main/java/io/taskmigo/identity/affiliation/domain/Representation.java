package io.taskmigo.identity.affiliation.domain;

import java.util.UUID;

/// On whose behalf a member works in a Project. It belongs to one membership and covers only days of it.
///
/// @param organizationId the represented Organization, which never changes
public record Representation(
    UUID id,
    UUID membershipId,
    UUID projectId,
    UUID userId,
    UUID organizationId,
    AffiliationPeriod period,
    long version
) {
    public Representation during(AffiliationPeriod next) {
        return new Representation(
            this.id,
            this.membershipId,
            this.projectId,
            this.userId,
            this.organizationId,
            next,
            this.version
        );
    }
}
