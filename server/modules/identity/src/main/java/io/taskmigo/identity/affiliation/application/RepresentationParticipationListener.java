package io.taskmigo.identity.affiliation.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.identity.user.application.internal.OrganizationPeopleDirectory;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectParticipationListener;
import java.time.Clock;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Ends the representations of an Organization that stops taking part in a Project.
@Transactional(propagation = Propagation.MANDATORY)
public class RepresentationParticipationListener implements ProjectParticipationListener {

    private final RepresentationRepository representations;
    private final RepresentationRecords records;
    private final OrganizationPeopleDirectory people;
    private final Clock clock;

    public RepresentationParticipationListener(
        RepresentationRepository representations,
        OrganizationPeopleDirectory people,
        OrganizationService organizations,
        AuditRecorder audits,
        Clock clock
    ) {
        this.representations = representations;
        this.records = new RepresentationRecords(representations, organizations, audits, clock);
        this.people = people;
        this.clock = clock;
    }

    @Override
    public void participationEnded(UUID projectId, UUID organizationId) {
        LocalDate today = LocalDate.now(this.clock);
        // The deletion of a User changes their representations too and locks no Project, so lock the Users first, in one
        // order, and read the representations after that.
        this.people.lockAll(this.representations.usersRepresenting(projectId, organizationId, today));
        this.records.close(this.representations.naming(projectId, organizationId, today));
    }
}
