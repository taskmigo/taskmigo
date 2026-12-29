package io.taskmigo.ticket.configuration;

import io.taskmigo.audit.application.privacy.AuditPrivacyService;
import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.eav.schema.application.EavSchemaService;
import io.taskmigo.eav.value.application.EavInstanceService;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.ticket.application.TicketAttributeSource;
import io.taskmigo.ticket.application.TicketQueryFieldCatalog;
import io.taskmigo.ticket.application.TicketQueryRepository;
import io.taskmigo.ticket.application.TicketRepository;
import io.taskmigo.ticket.application.TicketServiceImpl;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.discussion.application.CommentAttributeSource;
import io.taskmigo.ticket.discussion.application.CommentPurgeServiceImpl;
import io.taskmigo.ticket.discussion.application.CommentPurgeStep;
import io.taskmigo.ticket.discussion.application.TicketDiscussionRepository;
import io.taskmigo.ticket.discussion.application.TicketDiscussionServiceImpl;
import io.taskmigo.ticket.discussion.application.api.CommentPurgeService;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionService;
import io.taskmigo.ticket.field.application.TicketFieldRegistry;
import io.taskmigo.ticket.field.application.TicketFieldServiceImpl;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.type.application.TicketTypeRepository;
import io.taskmigo.ticket.type.application.TicketTypeServiceImpl;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import java.time.Clock;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class TicketConfiguration {

    @Bean
    TicketQueryFieldCatalog ticketQueryFieldCatalog(TicketFieldRegistry fields) {
        return new TicketQueryFieldCatalog(fields);
    }

    @Bean
    TicketFieldService ticketFieldService(
        TicketFieldRegistry fields,
        EavSchemaService schemas,
        WorkOwnershipService ownership
    ) {
        return new TicketFieldServiceImpl(fields, schemas, ownership);
    }

    @Bean
    TicketTypeService ticketTypeService(
        TicketTypeRepository repository,
        EavSchemaService schemas,
        TicketFieldRegistry fields,
        WorkOwnershipService ownership
    ) {
        return new TicketTypeServiceImpl(repository, schemas, fields, ownership, Clock.systemUTC());
    }

    @Bean
    TicketService ticketService(
        TicketTypeRepository ticketTypes,
        EavSchemaService schemas,
        EavInstanceService instances,
        TicketRepository tickets,
        TicketQueryRepository queries,
        AuditRecorder audits,
        WorkOwnershipService ownership
    ) {
        return new TicketServiceImpl(
            ticketTypes,
            schemas,
            instances,
            tickets,
            queries,
            audits,
            ownership,
            Clock.systemUTC()
        );
    }

    @Bean
    TicketDiscussionService ticketDiscussionService(
        TicketQueryRepository tickets,
        TicketDiscussionRepository discussions,
        AuditRecorder audits,
        WorkOwnershipService ownership
    ) {
        return new TicketDiscussionServiceImpl(tickets, discussions, audits, ownership, Clock.systemUTC());
    }

    @Bean
    CommentPurgeStep commentPurgeStep(
        TicketDiscussionRepository discussions,
        ObjectProvider<AuditPrivacyService> audits
    ) {
        return new CommentPurgeStep(discussions, audits.getIfAvailable(), Clock.systemUTC());
    }

    @Bean
    CommentPurgeService commentPurgeService(TicketDiscussionRepository discussions, CommentPurgeStep step) {
        return new CommentPurgeServiceImpl(discussions, step, Clock.systemUTC());
    }

    @Bean
    CommentAttributeSource commentAttributeSource(TicketDiscussionRepository discussions) {
        return new CommentAttributeSource(discussions);
    }

    @Bean
    TicketAttributeSource ticketAttributeSource(
        TicketRepository tickets,
        EavInstanceService instances,
        TicketQueryFieldCatalog fields
    ) {
        return new TicketAttributeSource(tickets, instances, fields);
    }
}
