package io.taskmigo.identity.affiliation.configuration;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.identity.affiliation.application.AffiliationRepository;
import io.taskmigo.identity.affiliation.application.DefaultAffiliationCleanupService;
import io.taskmigo.identity.affiliation.application.DefaultOrganizationDirectoryService;
import io.taskmigo.identity.affiliation.application.DefaultOrganizationPeopleService;
import io.taskmigo.identity.affiliation.application.DefaultProjectMembershipService;
import io.taskmigo.identity.affiliation.application.RepresentationParticipationListener;
import io.taskmigo.identity.affiliation.application.RepresentationRepository;
import io.taskmigo.identity.affiliation.application.api.OrganizationDirectoryService;
import io.taskmigo.identity.affiliation.application.api.OrganizationPeopleService;
import io.taskmigo.identity.affiliation.application.api.ProjectMembershipService;
import io.taskmigo.identity.affiliation.application.internal.AffiliationCleanupService;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.user.application.internal.OrganizationPeopleDirectory;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectParticipationListener;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class AffiliationApplicationConfiguration {

    @Bean
    AffiliationCleanupService defaultAffiliationCleanupService(
        AffiliationRepository affiliations,
        RepresentationRepository representations,
        OrganizationService organizations,
        AuditRecorder audits
    ) {
        return new DefaultAffiliationCleanupService(
            affiliations,
            representations,
            organizations,
            audits,
            Clock.systemUTC()
        );
    }

    @Bean
    ProjectParticipationListener representationParticipationListener(
        RepresentationRepository representations,
        OrganizationPeopleDirectory people,
        OrganizationService organizations,
        AuditRecorder audits
    ) {
        return new RepresentationParticipationListener(
            representations,
            people,
            organizations,
            audits,
            Clock.systemUTC()
        );
    }

    @Bean
    OrganizationPeopleService defaultOrganizationPeopleService(
        OrganizationPeopleDirectory people,
        AffiliationRepository affiliations,
        SubjectGrantQueryService grantQueries,
        MembershipService groupMemberships,
        WorkOwnershipService ownership,
        AuditRecorder audits
    ) {
        return new DefaultOrganizationPeopleService(
            people,
            affiliations,
            grantQueries,
            groupMemberships,
            ownership,
            audits,
            Clock.systemUTC()
        );
    }

    @Bean
    OrganizationDirectoryService defaultOrganizationDirectoryService(
        OrganizationPeopleDirectory people,
        AffiliationRepository affiliations,
        RepresentationRepository representations
    ) {
        return new DefaultOrganizationDirectoryService(people, affiliations, representations, Clock.systemUTC());
    }

    @Bean
    ProjectMembershipService defaultProjectMembershipService(
        OrganizationPeopleDirectory people,
        AffiliationRepository affiliations,
        RepresentationRepository representations,
        AccessScopes scopes,
        WorkOwnershipService ownership,
        ProjectService projects,
        OrganizationService organizations,
        AuditRecorder audits
    ) {
        return new DefaultProjectMembershipService(
            people,
            affiliations,
            representations,
            scopes,
            ownership,
            projects,
            organizations,
            audits,
            Clock.systemUTC()
        );
    }
}
