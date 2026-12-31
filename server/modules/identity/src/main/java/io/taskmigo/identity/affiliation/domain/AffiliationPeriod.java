package io.taskmigo.identity.affiliation.domain;

import io.taskmigo.identity.affiliation.AffiliationException;
import io.taskmigo.identity.affiliation.AffiliationState;
import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/// The days of one record, both of them included.
///
/// @param end the last day, or null while no end is set
public record AffiliationPeriod(LocalDate start, @Nullable LocalDate end) {
    private static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);
    private static final LocalDate LATEST = LocalDate.of(9999, 12, 31);

    public AffiliationPeriod {
        requireSupported(start);
        if (end != null) {
            requireSupported(end);
            if (end.isBefore(start)) {
                throw invalid("The end date cannot be before the start date");
            }
        }
    }

    public AffiliationState state(LocalDate today) {
        if (this.start.isAfter(today)) {
            return AffiliationState.UPCOMING;
        }
        return this.end != null && this.end.isBefore(today) ? AffiliationState.ENDED : AffiliationState.CURRENT;
    }

    /// Returns whether both periods have a day in common.
    public boolean overlaps(AffiliationPeriod other) {
        return (
            (other.end == null || !this.start.isAfter(other.end)) &&
            (this.end == null || !other.start.isAfter(this.end))
        );
    }

    /// Returns whether every day of the other period is one of this one.
    public boolean contains(AffiliationPeriod other) {
        return (
            !other.start.isBefore(this.start) &&
            (this.end == null || (other.end != null && !other.end.isAfter(this.end)))
        );
    }

    /// Returns the days that both periods have, or null when they have none.
    public @Nullable AffiliationPeriod common(AffiliationPeriod other) {
        if (!this.overlaps(other)) {
            return null;
        }
        LocalDate first = this.start.isAfter(other.start) ? this.start : other.start;
        LocalDate last = this.end == null || (other.end != null && other.end.isBefore(this.end)) ? other.end : this.end;
        return new AffiliationPeriod(first, last);
    }

    /// Refuses a change that would rewrite whether something has happened: a started record stays started and an ended
    /// one stays ended.
    public void requireChangeableTo(AffiliationPeriod next, LocalDate today) {
        AffiliationState current = this.state(today);
        if (current != AffiliationState.UPCOMING && next.start.isAfter(today)) {
            throw conflict("A record that has started cannot be moved into the future");
        }
        if (current == AffiliationState.ENDED && next.state(today) != AffiliationState.ENDED) {
            throw conflict("An ended record stays ended. Add a new record instead");
        }
    }

    private static void requireSupported(LocalDate date) {
        if (date.isBefore(EARLIEST) || date.isAfter(LATEST)) {
            throw invalid("Dates must be between 1900-01-01 and 9999-12-31");
        }
    }

    private static AffiliationException invalid(String message) {
        return new AffiliationException(AffiliationException.Type.INVALID_INPUT, message);
    }

    private static AffiliationException conflict(String message) {
        return new AffiliationException(AffiliationException.Type.CONFLICT, message);
    }
}
