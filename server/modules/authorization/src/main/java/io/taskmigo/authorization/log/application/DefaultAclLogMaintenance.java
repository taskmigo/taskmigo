package io.taskmigo.authorization.log.application;

import io.taskmigo.authorization.log.application.api.AclLogPrivacy;
import io.taskmigo.authorization.log.application.api.AclLogRetention;
import java.time.Instant;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Removes old entries and personal data.
public class DefaultAclLogMaintenance implements AclLogRetention, AclLogPrivacy {

    private final AclLogStore store;

    public DefaultAclLogMaintenance(AclLogStore store) {
        this.store = store;
    }

    @Transactional
    @Override
    public void deleteBefore(Instant cutoff) {
        this.store.deleteBefore(cutoff);
    }

    @Transactional
    @Override
    public void forgetUser(UUID userId) {
        this.store.forgetUser(userId);
    }
}
