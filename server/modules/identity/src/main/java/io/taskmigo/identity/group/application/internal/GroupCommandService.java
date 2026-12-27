package io.taskmigo.identity.group.application.internal;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.identity.group.domain.Group;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines Identity-internal Group profile commands executed inside a caller-owned application transaction.
public interface GroupCommandService {
    UUID createRuntime(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description
    );

    GroupMutationResult reconcileManaged(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description
    );

    Optional<Group> findByCode(AccessScope accessScope, @Nullable String code);

    void save(Group group);

    void delete(Group group);
}
