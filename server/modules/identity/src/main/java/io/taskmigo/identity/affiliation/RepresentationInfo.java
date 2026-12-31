package io.taskmigo.identity.affiliation;

import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// On whose behalf a member works in a Project, for some days.
///
/// @param membershipId the membership that it belongs to and whose days cover it
/// @param organizationId the represented Organization
/// @param endDate the last day, or null while no end is set
/// @param version changes with every change, so that a stale change can be refused
public record RepresentationInfo(
    UUID id,
    UUID membershipId,
    UUID organizationId,
    LocalDate startDate,
    @Nullable LocalDate endDate,
    AffiliationState state,
    long version
) {}
