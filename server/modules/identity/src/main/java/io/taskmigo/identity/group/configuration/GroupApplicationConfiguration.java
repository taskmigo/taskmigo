package io.taskmigo.identity.group.configuration;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.identity.group.application.DefaultGroupCommandService;
import io.taskmigo.identity.group.application.DefaultGroupService;
import io.taskmigo.identity.group.application.GroupCommandRepository;
import io.taskmigo.identity.group.application.GroupHierarchyRepository;
import io.taskmigo.identity.group.application.GroupManagementApplicationService;
import io.taskmigo.identity.group.application.GroupQueryRepository;
import io.taskmigo.identity.group.application.api.GroupManagementService;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.group.application.internal.GroupCommandService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class GroupApplicationConfiguration {

    @Bean
    GroupCommandService defaultGroupCommandService(GroupCommandRepository groups) {
        return new DefaultGroupCommandService(groups);
    }

    @Bean
    GroupService defaultGroupService(
        GroupCommandService commands,
        GroupQueryRepository groups,
        GroupHierarchyRepository hierarchies,
        SubjectGrantAssignmentService grantAssignments,
        SubjectGrantQueryService grantQueries
    ) {
        return new DefaultGroupService(commands, groups, hierarchies, grantAssignments, grantQueries);
    }

    @Bean
    GroupManagementService groupManagementApplicationService(
        GroupService groups,
        GroupQueryRepository queries,
        GroupCommandService commands,
        GroupHierarchyRepository hierarchies,
        SubjectGrantAssignmentService grantAssignments,
        SubjectGrantQueryService grantQueries,
        AccessInventory access,
        AuditRecorder audits
    ) {
        return new GroupManagementApplicationService(
            groups,
            queries,
            commands,
            hierarchies,
            grantAssignments,
            grantQueries,
            access,
            audits
        );
    }
}
