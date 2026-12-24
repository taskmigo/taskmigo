package io.taskmigo.identity.user.integration.audit;

import io.taskmigo.audit.application.privacy.AuditPrivacyService;
import io.taskmigo.authorization.log.application.api.AclLogPrivacy;
import io.taskmigo.identity.user.application.UserAuditScrubber;
import java.util.UUID;
import org.springframework.stereotype.Component;

/// Integrates User tombstone privacy cleanup with the histories that name Users: Audit and the ACL log.
@Component
final class DefaultUserAuditScrubber implements UserAuditScrubber {

    private final AuditPrivacyService audits;
    private final AclLogPrivacy aclLog;

    DefaultUserAuditScrubber(AuditPrivacyService audits, AclLogPrivacy aclLog) {
        this.audits = audits;
        this.aclLog = aclLog;
    }

    @Override
    public void scrub(UUID userId) {
        this.audits.scrubUser(userId);
        this.aclLog.forgetUser(userId);
    }
}
