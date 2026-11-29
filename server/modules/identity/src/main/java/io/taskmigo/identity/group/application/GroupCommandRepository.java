package io.taskmigo.identity.group.application;

import io.taskmigo.identity.group.domain.Group;
import io.taskmigo.identity.group.domain.GroupCode;
import java.util.Optional;

/// Persists canonical Group aggregate state for command use cases.
public interface GroupCommandRepository {
    /// Reports whether any persisted rows exist, including non-active records.
    boolean hasAny();

    Optional<Group> findByCode(GroupCode code);

    void save(Group group);

    void delete(Group group);
}
