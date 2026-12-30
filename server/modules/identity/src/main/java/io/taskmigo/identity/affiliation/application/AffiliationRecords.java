package io.taskmigo.identity.affiliation.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.identity.affiliation.AffiliationException;
import io.taskmigo.identity.affiliation.AffiliationInfo;
import io.taskmigo.identity.affiliation.AffiliationKind;
import io.taskmigo.identity.affiliation.AffiliationState;
import io.taskmigo.identity.affiliation.AffiliationType;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.identity.affiliation.domain.AffiliationPeriod;
import io.taskmigo.organization.model.OwnershipContext;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// The rules of dated records, which an Organization and a Project share.
///
/// The caller holds the lock of the User whose records change.
final class AffiliationRecords {

    private static final Comparator<Affiliation> NEWEST_FIRST = Comparator.<Affiliation, LocalDate>comparing(
        affiliation -> affiliation.period().start()
    )
        .reversed()
        .thenComparing(Affiliation::type)
        .thenComparing(Affiliation::id);

    private final AffiliationRepository affiliations;
    private final AuditRecorder audits;
    private final Clock clock;

    AffiliationRecords(AffiliationRepository affiliations, AuditRecorder audits, Clock clock) {
        this.affiliations = affiliations;
        this.audits = audits;
        this.clock = clock;
    }

    AffiliationInfo add(
        OwnershipContext owner,
        UUID userId,
        AffiliationType type,
        LocalDate startDate,
        @Nullable LocalDate endDate
    ) {
        AffiliationPeriod period = new AffiliationPeriod(startDate, endDate);
        Affiliation added = new Affiliation(
            UUID.randomUUID(),
            owner.organizationId(),
            owner.projectId(),
            userId,
            type,
            period,
            0
        );
        this.requireNoOverlap(owner, added);
        Affiliation stored = this.affiliations.add(added);
        AffiliationAudit.record(this.audits, stored, null, period);
        return this.info(stored);
    }

    AffiliationInfo change(
        OwnershipContext owner,
        UUID userId,
        UUID affiliationId,
        AffiliationKind kind,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        long version
    ) {
        Affiliation current = this.find(owner, userId, affiliationId, kind);
        if (current.version() != version) {
            throw conflict("The record was changed meanwhile. Load it again");
        }
        AffiliationPeriod period = new AffiliationPeriod(startDate, endDate);
        if (period.equals(current.period())) {
            return this.info(current);
        }
        current.period().requireChangeableTo(period, this.today());
        Affiliation changed = current.during(period);
        this.requireNoOverlap(owner, changed);
        Affiliation stored = this.affiliations.update(changed);
        AffiliationAudit.record(this.audits, stored, current.period(), period);
        return this.info(stored);
    }

    void remove(OwnershipContext owner, UUID userId, UUID affiliationId, AffiliationKind kind) {
        Affiliation current = this.find(owner, userId, affiliationId, kind);
        if (current.period().state(this.today()) != AffiliationState.UPCOMING) {
            throw conflict("A record that has started cannot be removed. End it instead");
        }
        this.affiliations.delete(current.id());
        AffiliationAudit.record(this.audits, current, current.period(), null);
    }

    /// Returns the records as callers see them, the newest start first.
    List<AffiliationInfo> infos(List<Affiliation> records) {
        return records.stream().sorted(NEWEST_FIRST).map(this::info).toList();
    }

    private Affiliation find(OwnershipContext owner, UUID userId, UUID affiliationId, AffiliationKind kind) {
        return this.affiliations
            .find(owner, userId, affiliationId)
            .filter(affiliation -> kind.includes(affiliation.type()))
            .orElseThrow(() -> new AffiliationException(AffiliationException.Type.NOT_FOUND, "Record not found"));
    }

    private void requireNoOverlap(OwnershipContext owner, Affiliation affiliation) {
        boolean overlaps = this.affiliations
            .of(owner, affiliation.userId())
            .stream()
            .filter(other -> !other.id().equals(affiliation.id()) && other.type() == affiliation.type())
            .anyMatch(other -> other.period().overlaps(affiliation.period()));
        if (overlaps) {
            throw conflict("Another record of this type already covers some of these days");
        }
    }

    private AffiliationInfo info(Affiliation affiliation) {
        AffiliationPeriod period = affiliation.period();
        return new AffiliationInfo(
            affiliation.id(),
            affiliation.type(),
            period.start(),
            period.end(),
            period.state(this.today()),
            affiliation.version()
        );
    }

    private LocalDate today() {
        return LocalDate.now(this.clock);
    }

    private static AffiliationException conflict(String message) {
        return new AffiliationException(AffiliationException.Type.CONFLICT, message);
    }
}
