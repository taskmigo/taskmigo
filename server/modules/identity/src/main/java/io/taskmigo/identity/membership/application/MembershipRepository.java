package io.taskmigo.identity.membership.application;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/// Persists targeted User-to-Group membership changes without loading Group aggregates or hierarchy state.
public interface MembershipRepository {
    void add(UUID groupId, UUID userId);

    void remove(UUID groupId, UUID userId);

    List<UUID> groupsForUser(UUID userId);

    /// Returns which of the Groups each of their direct members belongs to.
    Map<UUID, Set<UUID>> groupsByUser(Collection<UUID> groupIds);

    /// Returns whether any User is a direct member of the Group.
    boolean hasMembers(UUID groupId);

    boolean removeAllForUser(UUID userId);
}
