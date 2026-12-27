package io.taskmigo.authorization.statement.configuration;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.statement.application.DefaultStatementCommandService;
import io.taskmigo.authorization.statement.application.DefaultStatementService;
import io.taskmigo.authorization.statement.application.StatementCommandRepository;
import io.taskmigo.authorization.statement.application.StatementPolicyValidator;
import io.taskmigo.authorization.statement.application.StatementQueryRepository;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.authorization.statement.application.internal.StatementCommandService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class StatementApplicationConfiguration {

    @Bean
    StatementCommandService defaultStatementCommandService(
        StatementCommandRepository statements,
        StatementPolicyValidator policies
    ) {
        return new DefaultStatementCommandService(statements, policies);
    }

    @Bean
    StatementService defaultStatementService(
        StatementCommandService commands,
        StatementQueryRepository statements,
        AuditRecorder audits
    ) {
        return new DefaultStatementService(commands, statements, audits);
    }
}
