package io.taskmigo.identity.provisioning.application;

import io.taskmigo.identity.group.application.GroupCommandRepository;
import io.taskmigo.identity.provisioning.application.api.IdentityProvisioningEvidence;
import io.taskmigo.identity.user.application.UserCommandRepository;
import org.springframework.transaction.annotation.Transactional;

/// Checks persisted Identity state, including retained and tombstone Users.
@Transactional(readOnly = true)
public class DefaultIdentityProvisioningEvidence implements IdentityProvisioningEvidence {

    private final UserCommandRepository users;
    private final GroupCommandRepository groups;

    public DefaultIdentityProvisioningEvidence(UserCommandRepository users, GroupCommandRepository groups) {
        this.users = users;
        this.groups = groups;
    }

    @Override
    public boolean hasPersistedResources() {
        return this.users.hasAny() || this.groups.hasAny();
    }
}
