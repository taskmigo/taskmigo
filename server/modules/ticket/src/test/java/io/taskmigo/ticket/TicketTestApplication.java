package io.taskmigo.ticket;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.organization.application.api.OrganizationAccessSetup;
import io.taskmigo.organization.application.api.ProjectAccessSetup;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.persistence.autoconfigure.EntityScan;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.ComponentScan.Filter;
import org.springframework.context.annotation.FilterType;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

@SpringBootConfiguration
@EnableAutoConfiguration
@EntityScan(basePackages = { "io.taskmigo.eav", "io.taskmigo.organization", "io.taskmigo.ticket" })
@EnableJpaRepositories(basePackages = { "io.taskmigo.eav", "io.taskmigo.organization", "io.taskmigo.ticket" })
@ComponentScan(
    basePackages = { "io.taskmigo.eav", "io.taskmigo.organization", "io.taskmigo.ticket" },
    excludeFilters = @Filter(type = FilterType.ANNOTATION, classes = SpringBootConfiguration.class)
)
public class TicketTestApplication {

    /// The Ticket module records through the shared recorder; persistence tests run with audit disabled.
    @Bean
    AuditRecorder auditRecorder() {
        return (entityType, entityId, operation, changes) -> {};
    }

    /// Persistence tests decide about no access.
    @Bean
    OrganizationAccessSetup organizationAccessSetup() {
        return (_, _) -> {};
    }

    @Bean
    ProjectAccessSetup projectAccessSetup() {
        return (_, _, _) -> {};
    }
}
