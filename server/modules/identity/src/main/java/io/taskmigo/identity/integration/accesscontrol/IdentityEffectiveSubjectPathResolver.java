package io.taskmigo.identity.integration.accesscontrol;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.subject.application.resolution.EffectiveSubjectPathResolver;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.application.GroupHierarchyRepository;
import io.taskmigo.identity.group.application.GroupQueryRepository;
import io.taskmigo.identity.membership.application.MembershipRepository;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.application.UserQueryRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/// Explains through which Groups a User receives grants.
@Service
public class IdentityEffectiveSubjectPathResolver implements EffectiveSubjectPathResolver {

    private final UserQueryRepository users;
    private final GroupQueryRepository groups;
    private final MembershipRepository memberships;
    private final GroupHierarchyRepository hierarchies;

    public IdentityEffectiveSubjectPathResolver(
        UserQueryRepository users,
        GroupQueryRepository groups,
        MembershipRepository memberships,
        GroupHierarchyRepository hierarchies
    ) {
        this.users = users;
        this.groups = groups;
        this.memberships = memberships;
        this.hierarchies = hierarchies;
    }

    @Transactional(readOnly = true)
    @Override
    public List<Path> paths(UUID principalId) {
        if (!this.users.exists(principalId)) {
            throw new UserException(UserException.Type.NOT_FOUND, "User not found");
        }
        return this.pathsThrough(principalId, this.memberships.groupsForUser(principalId));
    }

    @Transactional(readOnly = true)
    @Override
    public List<Path> assumedPaths(UUID principalId, Collection<UUID> groupIds) {
        return this.pathsThrough(principalId, groupIds);
    }

    private List<Path> pathsThrough(UUID principalId, Collection<UUID> groupIds) {
        Map<UUID, Set<UUID>> reachable = new LinkedHashMap<>();
        for (UUID groupId : groupIds) {
            Set<UUID> inherited = new LinkedHashSet<>(Set.of(groupId));
            inherited.addAll(this.hierarchies.descendantGroupIds(Set.of(groupId)));
            reachable.put(groupId, inherited);
        }
        Map<UUID, GroupInfo> named = this.named(reachable);

        List<Path> paths = new ArrayList<>();
        paths.add(new Path(IdentitySubjects.user(principalId), List.of()));
        reachable.forEach((groupId, inherited) -> {
            Step membership = step(groupId, named);
            for (UUID inheritedId : inherited) {
                List<Step> through = inheritedId.equals(groupId)
                    ? List.of(membership)
                    : List.of(membership, step(inheritedId, named));
                paths.add(new Path(IdentitySubjects.group(inheritedId), through));
            }
        });
        return List.copyOf(paths);
    }

    private Map<UUID, GroupInfo> named(Map<UUID, Set<UUID>> reachable) {
        Set<UUID> ids = new HashSet<>();
        reachable.values().forEach(ids::addAll);
        return ids.isEmpty()
            ? Map.of()
            : this.groups.findByIds(ids).stream().collect(Collectors.toMap(GroupInfo::id, Function.identity()));
    }

    private static Step step(UUID groupId, Map<UUID, GroupInfo> named) {
        GroupInfo group = named.get(groupId);
        // A Group that does not exist gives nothing, so its access scope does not matter.
        return group == null
            ? new Step(groupId, groupId.toString(), AccessScope.INSTANCE)
            : new Step(groupId, group.displayName(), group.accessScope());
    }
}
