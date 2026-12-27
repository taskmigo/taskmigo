package io.taskmigo.identity.membership.application;

import java.util.List;
import java.util.UUID;

/// Persists targeted User-to-Group membership changes without loading Group aggregates or hierarchy state.
public interface MembershipRepository {
    void add(UUID groupId, UUID userId);

    void remove(UUID groupId, UUID userId);

    List<UUID> groupsForUser(UUID userId);

    /// Returns whether any User is a direct member of the Group.
    boolean hasMembers(UUID groupId);

    boolean removeAllForUser(UUID userId);
}
