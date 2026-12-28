package io.taskmigo.identity.membership.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates Membership commands through Group/User application APIs and an application-owned repository.
@Transactional
public class DefaultMembershipService implements MembershipService {

    private final MembershipRepository memberships;
    private final GroupService groups;
    private final UserCommandService users;

    public DefaultMembershipService(MembershipRepository memberships, GroupService groups, UserCommandService users) {
        this.memberships = memberships;
        this.groups = groups;
        this.users = users;
    }

    @Override
    public void addMember(AccessScope accessScope, UUID groupId, UUID userId) {
        this.groups.requireGroups(accessScope, Set.of(groupId));
        this.requireLocked(userId);
        this.memberships.add(groupId, userId);
    }

    @Override
    public void setGroupsForUser(AccessScope accessScope, UUID userId, Collection<UUID> groupIds) {
        Set<UUID> requested = Set.copyOf(groupIds);
        this.groups.requireGroups(accessScope, requested);
        this.requireLocked(userId);
        Set<UUID> current = this.groupsForUser(accessScope, userId);
        this.requireKeepsGlobal(current, requested);
        requested
            .stream()
            .filter(groupId -> !current.contains(groupId))
            .forEach(groupId -> this.memberships.add(groupId, userId));
        current
            .stream()
            .filter(groupId -> !requested.contains(groupId))
            .forEach(groupId -> this.memberships.remove(groupId, userId));
    }

    @Transactional(readOnly = true)
    @Override
    public Set<UUID> groupsForUser(AccessScope accessScope, UUID userId) {
        return this.groups.ownedGroups(accessScope, this.memberships.groupsForUser(userId));
    }

    /// Every User stays in the Global Group. This is an invariant of membership, whoever asks for the change.
    private void requireKeepsGlobal(Set<UUID> current, Set<UUID> requested) {
        if (requested.containsAll(current)) {
            return;
        }
        boolean removesGlobal = this.groups
            .globalGroupId()
            .filter(global -> current.contains(global) && !requested.contains(global))
            .isPresent();
        if (removesGlobal) {
            throw new UserException(
                UserException.Type.CONFLICT,
                "Every User belongs to the Global Group, which cannot be removed"
            );
        }
    }

    @Transactional(readOnly = true)
    @Override
    public Map<UUID, Set<UUID>> groupsByUser(AccessScope accessScope) {
        return this.memberships.groupsByUser(this.groups.ownedGroups(accessScope));
    }

    private void requireLocked(UUID userId) {
        var user = this.users
            .findByIdForUpdate(userId)
            .orElseThrow(() -> new UserException(UserException.Type.NOT_FOUND, "User not found"));
        user.requireMutable();
    }
}
