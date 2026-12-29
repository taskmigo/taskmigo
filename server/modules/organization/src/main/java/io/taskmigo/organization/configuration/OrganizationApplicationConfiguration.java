package io.taskmigo.organization.configuration;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.organization.application.DefaultOrganizationManagementService;
import io.taskmigo.organization.application.DefaultOrganizationService;
import io.taskmigo.organization.application.DefaultProjectService;
import io.taskmigo.organization.application.DefaultWorkOwnershipService;
import io.taskmigo.organization.application.OrganizationStore;
import io.taskmigo.organization.application.ProjectStore;
import io.taskmigo.organization.application.api.OrganizationAccessSetup;
import io.taskmigo.organization.application.api.OrganizationManagementService;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.provisioning.application.DefaultOrganizationProvisioningService;
import io.taskmigo.organization.provisioning.application.api.OrganizationProvisioningService;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class OrganizationApplicationConfiguration {

    @Bean
    OrganizationService defaultOrganizationService(OrganizationStore organizations) {
        return new DefaultOrganizationService(organizations);
    }

    @Bean
    OrganizationManagementService defaultOrganizationManagementService(
        OrganizationStore organizations,
        OrganizationAccessSetup access,
        AuditRecorder audits
    ) {
        return new DefaultOrganizationManagementService(organizations, access, audits, Clock.systemUTC());
    }

    @Bean
    WorkOwnershipService defaultWorkOwnershipService(OrganizationStore organizations) {
        return new DefaultWorkOwnershipService(organizations);
    }

    @Bean
    ProjectService defaultProjectService(ProjectStore projects) {
        return new DefaultProjectService(projects);
    }

    @Bean
    OrganizationProvisioningService defaultOrganizationProvisioningService(OrganizationStore organizations) {
        return new DefaultOrganizationProvisioningService(organizations);
    }
}
