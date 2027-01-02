package io.taskmigo.identity.user.configuration;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.identity.affiliation.application.internal.AffiliationCleanupService;
import io.taskmigo.identity.configuration.application.api.ConfigurationService;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.membership.application.internal.MembershipCleanupService;
import io.taskmigo.identity.user.application.DefaultUserCommandService;
import io.taskmigo.identity.user.application.DefaultUserCredentialService;
import io.taskmigo.identity.user.application.DefaultUserDeletionLifecycleService;
import io.taskmigo.identity.user.application.DefaultUserDisplayService;
import io.taskmigo.identity.user.application.DefaultUserLanguageService;
import io.taskmigo.identity.user.application.DefaultUserLockService;
import io.taskmigo.identity.user.application.DefaultUserOrderingService;
import io.taskmigo.identity.user.application.DefaultUserRetentionService;
import io.taskmigo.identity.user.application.DefaultUserService;
import io.taskmigo.identity.user.application.DefaultUserSessionLifecycleService;
import io.taskmigo.identity.user.application.DefaultUserTimeZoneService;
import io.taskmigo.identity.user.application.DefaultUserTombstoneService;
import io.taskmigo.identity.user.application.ScopedGrantApplicationService;
import io.taskmigo.identity.user.application.TimeZoneCatalog;
import io.taskmigo.identity.user.application.UserAccessRevocationService;
import io.taskmigo.identity.user.application.UserAuditScrubber;
import io.taskmigo.identity.user.application.UserCommandRepository;
import io.taskmigo.identity.user.application.UserCredentialMutationService;
import io.taskmigo.identity.user.application.UserDisplayRepository;
import io.taskmigo.identity.user.application.UserLanguageRepository;
import io.taskmigo.identity.user.application.UserManagingOrganizationApplicationService;
import io.taskmigo.identity.user.application.UserOrderingRepository;
import io.taskmigo.identity.user.application.UserQueryRepository;
import io.taskmigo.identity.user.application.UserRegistrationApplicationService;
import io.taskmigo.identity.user.application.UserRetentionBatchService;
import io.taskmigo.identity.user.application.UserSessionStore;
import io.taskmigo.identity.user.application.UserSettingsRepository;
import io.taskmigo.identity.user.application.UserTimeZoneRepository;
import io.taskmigo.identity.user.application.UserUpdateApplicationService;
import io.taskmigo.identity.user.application.api.ScopedGrantService;
import io.taskmigo.identity.user.application.api.UserCredentialService;
import io.taskmigo.identity.user.application.api.UserDisplayService;
import io.taskmigo.identity.user.application.api.UserErasureListener;
import io.taskmigo.identity.user.application.api.UserLanguageService;
import io.taskmigo.identity.user.application.api.UserLockService;
import io.taskmigo.identity.user.application.api.UserManagingOrganizationService;
import io.taskmigo.identity.user.application.api.UserOrderingService;
import io.taskmigo.identity.user.application.api.UserRegistrationService;
import io.taskmigo.identity.user.application.api.UserRetentionService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.identity.user.application.api.UserSessionLifecycleService;
import io.taskmigo.identity.user.application.api.UserTimeZoneService;
import io.taskmigo.identity.user.application.api.UserUpdateService;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.application.internal.UserDeletionLifecycleService;
import io.taskmigo.identity.user.application.internal.UserTombstoneService;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import java.time.Clock;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class UserApplicationConfiguration {

    @Bean
    UserAccessRevocationService userAccessRevocationService(
        SubjectGrantQueryService grantQueries,
        SubjectGrantAssignmentService grantAssignments,
        MembershipCleanupService memberships,
        UserSessionStore sessions,
        AffiliationCleanupService affiliations
    ) {
        return new UserAccessRevocationService(grantQueries, grantAssignments, memberships, sessions, affiliations);
    }

    @Bean
    UserDeletionLifecycleService defaultUserDeletionLifecycleService(
        ConfigurationService configuration,
        UserAccessRevocationService access,
        UserTombstoneService tombstones,
        UserCommandService users,
        AuditRecorder audits
    ) {
        return new DefaultUserDeletionLifecycleService(configuration, access, tombstones, users, audits);
    }

    @Bean
    UserTombstoneService defaultUserTombstoneService(
        UserCommandService users,
        UserAccessRevocationService access,
        UserSettingsRepository settings,
        UserAuditScrubber auditScrubber,
        AuditRecorder audits,
        ObjectProvider<UserErasureListener> erasures
    ) {
        return new DefaultUserTombstoneService(
            users,
            access,
            settings,
            auditScrubber,
            audits,
            // Read at each erasure: a listener can need beans that need this one.
            () -> erasures.orderedStream().toList()
        );
    }

    @Bean
    UserLockService userLockService(UserCommandService users) {
        return new DefaultUserLockService(users);
    }

    @Bean
    UserCommandService defaultUserCommandService(UserCommandRepository users) {
        return new DefaultUserCommandService(users);
    }

    @Bean
    UserLanguageService userLanguageService(UserLanguageRepository languages) {
        return new DefaultUserLanguageService(languages);
    }

    @Bean
    UserOrderingService userOrderingService(UserOrderingRepository orderings) {
        return new DefaultUserOrderingService(orderings);
    }

    @Bean
    UserDisplayService userDisplayService(UserDisplayRepository displays) {
        return new DefaultUserDisplayService(displays);
    }

    @Bean
    UserTimeZoneService userTimeZoneService(UserTimeZoneRepository timeZones) {
        return new DefaultUserTimeZoneService(timeZones, new TimeZoneCatalog());
    }

    @Bean
    UserCredentialService userCredentialService(
        UserQueryRepository queries,
        UserCommandService users,
        UserCredentialMutationService mutations,
        AccessInventory access
    ) {
        return new DefaultUserCredentialService(queries, users, mutations, access);
    }

    @Bean
    UserCredentialMutationService userCredentialMutationService(
        UserCommandService users,
        UserSessionStore sessions,
        AuditRecorder audits
    ) {
        return new UserCredentialMutationService(users, sessions, audits);
    }

    @Bean
    UserSessionLifecycleService userSessionLifecycleService(UserCommandService users) {
        return new DefaultUserSessionLifecycleService(users);
    }

    @Bean
    UserService defaultUserService(
        UserQueryRepository users,
        UserCommandService commands,
        SubjectGrantQueryService grantQueries,
        SubjectGrantAssignmentService grantAssignments,
        UserDeletionLifecycleService deletion,
        AuditRecorder audits
    ) {
        return new DefaultUserService(
            users,
            commands,
            grantQueries,
            grantAssignments,
            deletion,
            audits,
            Clock.systemUTC()
        );
    }

    @Bean
    UserRetentionBatchService userRetentionBatchService(UserCommandService users, UserTombstoneService tombstones) {
        return new UserRetentionBatchService(users, tombstones);
    }

    @Bean
    UserRetentionService defaultUserRetentionService(
        ConfigurationService configuration,
        UserRetentionBatchService batches
    ) {
        return new DefaultUserRetentionService(configuration, batches);
    }

    @Bean
    UserRegistrationService userRegistrationApplicationService(
        UserCommandService users,
        SubjectGrantAssignmentService grantAssignments,
        GroupService groups,
        MembershipService memberships,
        AccessInventory access,
        AuditRecorder audits
    ) {
        return new UserRegistrationApplicationService(users, grantAssignments, groups, memberships, access, audits);
    }

    @Bean
    UserUpdateService userUpdateApplicationService(
        UserQueryRepository queries,
        UserCommandService users,
        SubjectGrantQueryService grantQueries,
        SubjectGrantAssignmentService grantAssignments,
        GroupService groups,
        MembershipService memberships,
        AccessInventory access,
        AuditRecorder audits
    ) {
        return new UserUpdateApplicationService(
            queries,
            users,
            grantQueries,
            grantAssignments,
            groups,
            memberships,
            access,
            audits
        );
    }

    @Bean
    UserManagingOrganizationService userManagingOrganizationApplicationService(
        UserQueryRepository queries,
        UserCommandService users,
        SubjectGrantQueryService grantQueries,
        MembershipService memberships,
        GroupService groups,
        AccessInventory access,
        WorkOwnershipService ownership,
        AuditRecorder audits
    ) {
        return new UserManagingOrganizationApplicationService(
            queries,
            users,
            grantQueries,
            memberships,
            groups,
            access,
            ownership,
            audits
        );
    }

    @Bean
    ScopedGrantService scopedGrantApplicationService(
        UserQueryRepository users,
        SubjectGrantQueryService grantQueries,
        SubjectGrantAssignmentService grantAssignments,
        MembershipService memberships,
        AccessInventory access,
        AuditRecorder audits
    ) {
        return new ScopedGrantApplicationService(users, grantQueries, grantAssignments, memberships, access, audits);
    }
}
