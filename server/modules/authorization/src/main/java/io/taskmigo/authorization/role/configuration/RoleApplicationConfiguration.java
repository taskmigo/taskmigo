package io.taskmigo.authorization.role.configuration;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.role.application.DefaultRoleAuthorizationService;
import io.taskmigo.authorization.role.application.DefaultRoleCommandService;
import io.taskmigo.authorization.role.application.DefaultRoleService;
import io.taskmigo.authorization.role.application.RoleAttributeSource;
import io.taskmigo.authorization.role.application.RoleCommandRepository;
import io.taskmigo.authorization.role.application.RoleHierarchyRepository;
import io.taskmigo.authorization.role.application.RoleManagementApplicationService;
import io.taskmigo.authorization.role.application.RoleQueryRepository;
import io.taskmigo.authorization.role.application.api.RoleAuthorizationService;
import io.taskmigo.authorization.role.application.api.RoleManagementService;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.role.application.internal.RoleCommandService;
import io.taskmigo.authorization.statement.application.api.StatementService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class RoleApplicationConfiguration {

    @Bean
    RoleCommandService defaultRoleCommandService(RoleCommandRepository roles, RoleHierarchyRepository hierarchies) {
        return new DefaultRoleCommandService(roles, hierarchies);
    }

    @Bean
    RoleService defaultRoleService(
        RoleCommandService commands,
        RoleQueryRepository roles,
        RoleHierarchyRepository hierarchies
    ) {
        return new DefaultRoleService(commands, roles, hierarchies);
    }

    @Bean
    RoleAuthorizationService defaultRoleAuthorizationService(
        RoleCommandService roles,
        RoleQueryRepository queries,
        StatementService statements,
        AccessInventory access,
        AuditRecorder audits
    ) {
        return new DefaultRoleAuthorizationService(roles, queries, statements, access, audits);
    }

    @Bean
    RoleManagementService roleManagementApplicationService(
        RoleService roles,
        RoleQueryRepository queries,
        RoleCommandService commands,
        StatementService statements,
        AccessInventory access,
        AuditRecorder audits
    ) {
        return new RoleManagementApplicationService(roles, queries, commands, statements, access, audits);
    }

    @Bean
    RoleAttributeSource roleAttributeSource(RoleQueryRepository roles) {
        return new RoleAttributeSource(roles);
    }
}
