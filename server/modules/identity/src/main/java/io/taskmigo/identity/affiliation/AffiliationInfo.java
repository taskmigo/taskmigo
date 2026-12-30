package io.taskmigo.identity.affiliation;

import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// One membership or engagement.
///
/// @param endDate the last day of the record, or null while no end is set
/// @param version changes with every change, so that a stale change can be refused
public record AffiliationInfo(
    UUID id,
    AffiliationType type,
    LocalDate startDate,
    @Nullable LocalDate endDate,
    AffiliationState state,
    long version
) {}
