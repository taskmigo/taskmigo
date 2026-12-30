package io.taskmigo.identity.provisioning.configuration;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.delegation.application.api.AccessChangeGuard;
import io.taskmigo.authorization.provisioning.application.api.ScopeAccessProvisioningService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.identity.group.application.GroupHierarchyRepository;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.group.application.internal.GroupCommandService;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.provisioning.application.ArchivedOrganizationAccessGuard;
import io.taskmigo.identity.provisioning.application.DefaultAccessScopeProvisioningService;
import io.taskmigo.identity.provisioning.application.DefaultGroupProvisioningService;
import io.taskmigo.identity.provisioning.application.DefaultIdentityProvisioningService;
import io.taskmigo.identity.provisioning.application.IdentityOrganizationAccessSetup;
import io.taskmigo.identity.provisioning.application.IdentityProjectAccessSetup;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import io.taskmigo.identity.provisioning.application.api.IdentityProvisioningService;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.application.internal.UserDeletionLifecycleService;
import io.taskmigo.organization.application.api.OrganizationAccessSetup;
import io.taskmigo.organization.application.api.ProjectAccessSetup;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class ProvisioningApplicationConfiguration {

    @Bean
    GroupProvisioningService defaultGroupProvisioningService(
        GroupCommandService groups,
        GroupHierarchyRepository hierarchies,
        SubjectGrantAssignmentService grantAssignments,
        SubjectGrantQueryService grantQueries,
        AuditRecorder audits
    ) {
        return new DefaultGroupProvisioningService(groups, hierarchies, grantAssignments, grantQueries, audits);
    }

    @Bean
    IdentityProvisioningService defaultIdentityProvisioningService(
        UserCommandService users,
        SubjectGrantAssignmentService grantAssignments,
        SubjectGrantQueryService grantQueries,
        MembershipService memberships,
        GroupService groupService,
        UserDeletionLifecycleService deletion,
        AuditRecorder audits
    ) {
        return new DefaultIdentityProvisioningService(
            users,
            grantAssignments,
            grantQueries,
            memberships,
            groupService,
            deletion,
            audits,
            Clock.systemUTC()
        );
    }

    @Bean
    AccessScopeProvisioningService defaultAccessScopeProvisioningService(
        ScopeAccessProvisioningService access,
        UserCommandService users,
        SubjectGrantAssignmentService grants,
        AuditRecorder audits
    ) {
        return new DefaultAccessScopeProvisioningService(access, users, grants, audits);
    }

    @Bean
    OrganizationAccessSetup identityOrganizationAccessSetup(AccessScopeProvisioningService provisioning) {
        return new IdentityOrganizationAccessSetup(provisioning);
    }

    @Bean
    ProjectAccessSetup identityProjectAccessSetup(AccessScopeProvisioningService provisioning) {
        return new IdentityProjectAccessSetup(provisioning);
    }

    @Bean
    AccessChangeGuard archivedOrganizationAccessGuard(WorkOwnershipService ownership, AccessScopes scopes) {
        return new ArchivedOrganizationAccessGuard(ownership, scopes);
    }
}
