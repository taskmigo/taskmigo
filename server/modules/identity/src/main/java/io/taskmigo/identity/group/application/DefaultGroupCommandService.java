package io.taskmigo.identity.group.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.identity.group.application.internal.GroupCommandService;
import io.taskmigo.identity.group.application.internal.GroupMutationResult;
import io.taskmigo.identity.group.domain.Group;
import io.taskmigo.identity.group.domain.GroupCode;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Applies canonical Group profile mutations through an application-owned repository abstraction.
///
/// Transaction scope is owned by the calling runtime or managed-provisioning use case.
public final class DefaultGroupCommandService implements GroupCommandService {

    private final GroupCommandRepository groups;

    public DefaultGroupCommandService(GroupCommandRepository groups) {
        this.groups = groups;
    }

    @Override
    public UUID createRuntime(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description
    ) {
        Group group = Group.create(UUID.randomUUID(), accessScope, code, displayName, description);
        this.groups.save(group);
        return group.id();
    }

    @Override
    public GroupMutationResult reconcileManaged(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description
    ) {
        GroupCode normalizedCode = GroupCode.of(code);
        Group existing = this.groups.findByCode(accessScope, normalizedCode).orElse(null);
        if (existing == null) {
            Group created = Group.install(
                UUID.randomUUID(),
                accessScope,
                normalizedCode.value(),
                displayName,
                description
            );
            this.groups.save(created);
            return new GroupMutationResult(created.id(), true, true);
        }

        boolean changed = existing.reconcileProfile(displayName, description);
        if (changed) {
            this.groups.save(existing);
        }
        return new GroupMutationResult(existing.id(), false, changed);
    }

    @Override
    public Optional<Group> findByCode(AccessScope accessScope, @Nullable String code) {
        return this.groups.findByCode(accessScope, GroupCode.of(code));
    }

    @Override
    public void save(Group group) {
        this.groups.save(group);
    }

    @Override
    public void delete(Group group) {
        this.groups.delete(group);
    }
}
