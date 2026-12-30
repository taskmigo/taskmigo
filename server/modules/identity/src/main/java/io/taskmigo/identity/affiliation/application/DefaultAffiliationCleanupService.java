package io.taskmigo.identity.affiliation.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.identity.affiliation.AffiliationState;
import io.taskmigo.identity.affiliation.application.internal.AffiliationCleanupService;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.identity.affiliation.domain.AffiliationPeriod;
import java.time.Clock;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Ends the records of a deleted User in the transaction that deletes them.
@Transactional
public class DefaultAffiliationCleanupService implements AffiliationCleanupService {

    private final AffiliationRepository affiliations;
    private final AuditRecorder audits;
    private final Clock clock;

    public DefaultAffiliationCleanupService(AffiliationRepository affiliations, AuditRecorder audits, Clock clock) {
        this.affiliations = affiliations;
        this.audits = audits;
        this.clock = clock;
    }

    @Override
    public void endAllForUser(UUID userId) {
        LocalDate today = LocalDate.now(this.clock);
        this.affiliations.ofUser(userId).forEach(affiliation -> this.end(affiliation, today));
    }

    private void end(Affiliation affiliation, LocalDate today) {
        AffiliationPeriod period = affiliation.period();
        if (period.state(today) == AffiliationState.UPCOMING) {
            this.affiliations.delete(affiliation.id());
            AffiliationAudit.record(this.audits, affiliation, period, null);
        } else if (period.end() == null || period.end().isAfter(today)) {
            AffiliationPeriod ended = new AffiliationPeriod(period.start(), today);
            this.affiliations.update(affiliation.during(ended));
            AffiliationAudit.record(this.audits, affiliation, period, ended);
        }
    }
}
