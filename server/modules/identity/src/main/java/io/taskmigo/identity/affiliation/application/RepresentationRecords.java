package io.taskmigo.identity.affiliation.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AccessScopeAudit;
import io.taskmigo.identity.affiliation.AffiliationException;
import io.taskmigo.identity.affiliation.AffiliationState;
import io.taskmigo.identity.affiliation.RepresentationInfo;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.identity.affiliation.domain.AffiliationPeriod;
import io.taskmigo.identity.affiliation.domain.Representation;
import io.taskmigo.organization.application.api.OrganizationService;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;
import org.jspecify.annotations.Nullable;

/// The rules of representations, and what happens to them when what they depend on changes.
///
/// The caller holds the lock of the Project or of the User whose representations change.
final class RepresentationRecords {

    private static final Comparator<Representation> NEWEST_FIRST = Comparator.<Representation, LocalDate>comparing(
        representation -> representation.period().start()
    )
        .reversed()
        .thenComparing(Representation::organizationId)
        .thenComparing(Representation::id);

    private final RepresentationRepository representations;
    private final OrganizationService organizations;
    private final AuditRecorder audits;
    private final Clock clock;

    RepresentationRecords(
        RepresentationRepository representations,
        OrganizationService organizations,
        AuditRecorder audits,
        Clock clock
    ) {
        this.representations = representations;
        this.organizations = organizations;
        this.audits = audits;
        this.clock = clock;
    }

    /// Adds a representation to the membership that covers all of its days.
    ///
    /// @param memberships the memberships of the User in the Project
    RepresentationInfo add(
        UUID projectId,
        UUID userId,
        List<Affiliation> memberships,
        UUID organizationId,
        AffiliationPeriod period
    ) {
        Affiliation membership = memberships
            .stream()
            .filter(candidate -> candidate.period().contains(period))
            .findFirst()
            .orElseThrow(RepresentationRecords::outsideMembership);
        Representation added = new Representation(
            UUID.randomUUID(),
            membership.id(),
            projectId,
            userId,
            organizationId,
            period,
            0
        );
        this.requireNoOverlap(added);
        Representation stored = this.representations.add(added);
        this.record(stored, null, period);
        return this.info(stored);
    }

    /// Changes the days of a representation that still has the given version.
    ///
    /// @param requireJoinable refuses an Organization that can gain no day, and is asked only when days are added
    RepresentationInfo change(
        UUID projectId,
        UUID userId,
        UUID representationId,
        List<Affiliation> memberships,
        AffiliationPeriod period,
        long version,
        Consumer<UUID> requireJoinable
    ) {
        Representation current = this.find(projectId, userId, representationId);
        if (current.version() != version) {
            throw conflict("The representation was changed meanwhile. Load it again");
        }
        if (period.equals(current.period())) {
            return this.info(current);
        }
        current.period().requireChangeableTo(period, this.today());
        if (!current.period().contains(period)) {
            requireJoinable.accept(current.organizationId());
            boolean covered = memberships
                .stream()
                .anyMatch(
                    membership -> membership.id().equals(current.membershipId()) && membership.period().contains(period)
                );
            if (!covered) {
                throw outsideMembership();
            }
        }
        Representation changed = current.during(period);
        this.requireNoOverlap(changed);
        Representation stored = this.representations.update(changed);
        this.record(stored, current.period(), period);
        return this.info(stored);
    }

    void remove(UUID projectId, UUID userId, UUID representationId) {
        Representation current = this.find(projectId, userId, representationId);
        if (current.period().state(this.today()) != AffiliationState.UPCOMING) {
            throw conflict("A representation that has started cannot be removed. End it instead");
        }
        this.delete(current);
    }

    /// Cuts the representations of a membership to its new days, before or after the membership itself is saved.
    void cut(UUID projectId, UUID userId, UUID membershipId, AffiliationPeriod days) {
        LocalDate today = this.today();
        this.ofMembership(projectId, userId, membershipId).forEach(representation -> {
            AffiliationPeriod left = representation.period().common(days);
            if (left == null) {
                if (representation.period().state(today) != AffiliationState.UPCOMING) {
                    throw conflict("A representation that has started would have no day left. Change its dates first");
                }
                this.delete(representation);
            } else if (!left.equals(representation.period())) {
                this.shorten(representation, left);
            }
        });
    }

    /// Removes the representations of a membership that is about to be removed. Only an Upcoming membership can be, and
    /// all of its representations are Upcoming.
    void removeWith(UUID projectId, UUID userId, UUID membershipId) {
        LocalDate today = this.today();
        this.ofMembership(projectId, userId, membershipId)
            .stream()
            .filter(representation -> representation.period().state(today) == AffiliationState.UPCOMING)
            .forEach(this::delete);
    }

    /// Ends the Current representations today and removes the Upcoming ones.
    void close(List<Representation> open) {
        LocalDate today = this.today();
        open.forEach(representation -> {
            AffiliationPeriod period = representation.period();
            if (period.state(today) == AffiliationState.UPCOMING) {
                this.delete(representation);
            } else if (period.end() == null || period.end().isAfter(today)) {
                this.shorten(representation, new AffiliationPeriod(period.start(), today));
            }
        });
    }

    /// Returns the representations as callers see them, the newest start first.
    List<RepresentationInfo> infos(List<Representation> records) {
        return records.stream().sorted(NEWEST_FIRST).map(this::info).toList();
    }

    private List<Representation> ofMembership(UUID projectId, UUID userId, UUID membershipId) {
        return this.representations
            .of(projectId, userId)
            .stream()
            .filter(representation -> representation.membershipId().equals(membershipId))
            .toList();
    }

    private Representation find(UUID projectId, UUID userId, UUID representationId) {
        return this.representations
            .find(projectId, userId, representationId)
            .orElseThrow(() ->
                new AffiliationException(AffiliationException.Type.NOT_FOUND, "Representation not found")
            );
    }

    private void shorten(Representation representation, AffiliationPeriod days) {
        this.representations.update(representation.during(days));
        this.record(representation, representation.period(), days);
    }

    private void delete(Representation representation) {
        this.representations.delete(representation.id());
        this.record(representation, representation.period(), null);
    }

    private void requireNoOverlap(Representation representation) {
        boolean overlaps = this.representations
            .of(representation.projectId(), representation.userId())
            .stream()
            .filter(
                other ->
                    !other.id().equals(representation.id()) &&
                    other.organizationId().equals(representation.organizationId())
            )
            .anyMatch(other -> other.period().overlaps(representation.period()));
        if (overlaps) {
            throw conflict("Another representation of this Organization already covers some of these days");
        }
    }

    private void record(
        Representation representation,
        @Nullable AffiliationPeriod before,
        @Nullable AffiliationPeriod after
    ) {
        String organization = this.organizations.find(representation.organizationId()).orElseThrow().key();
        this.audits.record("user", representation.userId(), AuditOperation.UPDATE, () ->
            AccessScopeAudit.with(
                AccessScope.project(representation.projectId()),
                List.of(
                    AuditChange.visible(
                        "representation." + organization,
                        AffiliationAudit.days(before),
                        AffiliationAudit.days(after)
                    )
                )
            )
        );
    }

    private RepresentationInfo info(Representation representation) {
        AffiliationPeriod period = representation.period();
        return new RepresentationInfo(
            representation.id(),
            representation.membershipId(),
            representation.organizationId(),
            period.start(),
            period.end(),
            period.state(this.today()),
            representation.version()
        );
    }

    private LocalDate today() {
        return LocalDate.now(this.clock);
    }

    private static AffiliationException outsideMembership() {
        return conflict("A representation needs one membership that covers all its days");
    }

    private static AffiliationException conflict(String message) {
        return new AffiliationException(AffiliationException.Type.CONFLICT, message);
    }
}
