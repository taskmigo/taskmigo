package io.taskmigo.organization.configuration;

import io.taskmigo.organization.application.DefaultOrganizationService;
import io.taskmigo.organization.application.DefaultProjectService;
import io.taskmigo.organization.application.OrganizationStore;
import io.taskmigo.organization.application.ProjectStore;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.provisioning.application.DefaultOrganizationProvisioningService;
import io.taskmigo.organization.provisioning.application.api.OrganizationProvisioningService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class OrganizationApplicationConfiguration {

    @Bean
    OrganizationService defaultOrganizationService(OrganizationStore organizations) {
        return new DefaultOrganizationService(organizations);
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
