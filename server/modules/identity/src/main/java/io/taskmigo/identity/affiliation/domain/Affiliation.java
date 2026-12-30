package io.taskmigo.identity.affiliation.domain;

import io.taskmigo.identity.affiliation.AffiliationType;
import java.util.UUID;

/// One membership or engagement of a User in an Organization.
public record Affiliation(
    UUID id,
    UUID organizationId,
    UUID userId,
    AffiliationType type,
    AffiliationPeriod period,
    long version
) {
    public Affiliation during(AffiliationPeriod next) {
        return new Affiliation(this.id, this.organizationId, this.userId, this.type, next, this.version);
    }
}
