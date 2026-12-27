package io.taskmigo.identity.provisioning.application.api;

import io.taskmigo.identity.provisioning.IdentityProvisioningResult;
import java.util.Collection;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Reconciles managed Group state of the Instance without broadening the runtime Group API.
public interface GroupProvisioningService {
    IdentityProvisioningResult<UUID> reconcileGroup(
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        Collection<UUID> roleIds
    );

    boolean deleteGroup(String code);
}
