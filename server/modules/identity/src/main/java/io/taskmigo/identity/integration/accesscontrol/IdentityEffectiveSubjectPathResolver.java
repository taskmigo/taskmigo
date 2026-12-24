package io.taskmigo.identity.integration.accesscontrol;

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
        Map<UUID, String> names = this.names(reachable);

        List<Path> paths = new ArrayList<>();
        paths.add(new Path(IdentitySubjects.user(principalId), List.of()));
        reachable.forEach((groupId, inherited) -> {
            Step membership = step(groupId, names);
            for (UUID inheritedId : inherited) {
                List<Step> through = inheritedId.equals(groupId)
                    ? List.of(membership)
                    : List.of(membership, step(inheritedId, names));
                paths.add(new Path(IdentitySubjects.group(inheritedId), through));
            }
        });
        return List.copyOf(paths);
    }

    private Map<UUID, String> names(Map<UUID, Set<UUID>> reachable) {
        Set<UUID> ids = new HashSet<>();
        reachable.values().forEach(ids::addAll);
        return ids.isEmpty()
            ? Map.of()
            : this.groups.findByIds(ids).stream().collect(Collectors.toMap(GroupInfo::id, GroupInfo::displayName));
    }

    private static Step step(UUID groupId, Map<UUID, String> names) {
        return new Step(groupId, names.getOrDefault(groupId, groupId.toString()));
    }
}
