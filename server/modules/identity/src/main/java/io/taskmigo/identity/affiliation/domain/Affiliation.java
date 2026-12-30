package io.taskmigo.identity.affiliation.domain;

import io.taskmigo.identity.affiliation.AffiliationType;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// One membership or engagement of a User in an Organization, or one membership in a Project of it.
///
/// @param projectId the Project, or null for a record of the Organization itself
public record Affiliation(
    UUID id,
    UUID organizationId,
    @Nullable UUID projectId,
    UUID userId,
    AffiliationType type,
    AffiliationPeriod period,
    long version
) {
    public Affiliation during(AffiliationPeriod next) {
        return new Affiliation(
            this.id,
            this.organizationId,
            this.projectId,
            this.userId,
            this.type,
            next,
            this.version
        );
    }
}
