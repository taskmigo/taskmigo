package io.taskmigo.authorization.provisioning.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.provisioning.AuthorizationProvisioningResult;
import io.taskmigo.authorization.statement.StatementDefinition;
import java.util.Collection;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines installation/provisioning operations for managed authorization state.
public interface AuthorizationProvisioningService {
    AuthorizationProvisioningResult<UUID> reconcileStatement(AccessScope accessScope, StatementDefinition definition);

    AuthorizationProvisioningResult<UUID> reconcileRole(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        Collection<UUID> statementIds
    );

    UUID requireStatement(AccessScope accessScope, String code);

    UUID requireRole(AccessScope accessScope, String code);

    boolean deleteStatement(AccessScope accessScope, String code);

    boolean deleteRole(AccessScope accessScope, String code);
}
