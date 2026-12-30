package io.taskmigo.identity.integration.accesscontrol;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.resolution.EffectiveSubjectResolver;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.group.GroupException;
import io.taskmigo.identity.group.application.GroupHierarchyRepository;
import io.taskmigo.identity.group.application.GroupQueryRepository;
import io.taskmigo.identity.membership.application.MembershipRepository;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.application.UserQueryRepository;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/// Integrates Identity membership and hierarchy state with Access Control's effective-subject contract.
@Service
public class IdentityEffectiveSubjectResolver implements EffectiveSubjectResolver {

    private final UserQueryRepository users;
    private final GroupQueryRepository groups;
    private final MembershipRepository memberships;
    private final GroupHierarchyRepository hierarchies;

    public IdentityEffectiveSubjectResolver(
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

    /// Resolves a User subject together with every direct and inherited Group subject effective for that User.
    @Transactional(readOnly = true)
    @Override
    public Set<SubjectRef> resolve(UUID principalId) {
        if (!this.users.exists(principalId)) {
            throw new UserException(UserException.Type.NOT_FOUND, "User not found");
        }

        LinkedHashSet<SubjectRef> subjects = new LinkedHashSet<>();
        subjects.add(IdentitySubjects.user(principalId));
        List<UUID> directGroupIds = this.memberships.groupsForUser(principalId);
        if (!directGroupIds.isEmpty()) {
            this.hierarchies
                .descendantGroupIds(directGroupIds)
                .forEach(groupId -> subjects.add(IdentitySubjects.group(groupId)));
        }
        return Set.copyOf(subjects);
    }

    /// Expands Identity-owned subjects while treating subjects owned by other contexts as leaves.
    @Transactional(readOnly = true)
    @Override
    public Set<SubjectRef> expand(SubjectRef subject) {
        if (IdentitySubjects.isUser(subject)) {
            return this.resolve(subject.id());
        }
        if (!IdentitySubjects.isGroup(subject)) {
            return Set.of(subject);
        }
        if (!this.groups.exists(subject.id())) {
            throw new GroupException(GroupException.Type.NOT_FOUND, "Group not found");
        }

        LinkedHashSet<SubjectRef> subjects = new LinkedHashSet<>();
        this.hierarchies
            .descendantGroupIds(Set.of(subject.id()))
            .forEach(groupId -> subjects.add(IdentitySubjects.group(groupId)));
        return Set.copyOf(subjects);
    }

    @Transactional(readOnly = true)
    @Override
    public Set<SubjectRef> expandGroups(Collection<UUID> groupIds) {
        return this.hierarchies
            .descendantGroupIds(groupIds)
            .stream()
            .map(IdentitySubjects::group)
            .collect(Collectors.toUnmodifiableSet());
    }

    @Transactional(readOnly = true)
    @Override
    public boolean containsGroups(Set<AccessScope> accessScopes, Collection<UUID> groupIds) {
        return accessScopes
            .stream()
            .flatMap(accessScope -> this.groups.owned(accessScope, groupIds).stream())
            .collect(Collectors.toSet())
            .containsAll(groupIds);
    }

    @Transactional(readOnly = true)
    @Override
    public boolean isGroupUsed(UUID groupId) {
        return this.memberships.hasMembers(groupId) || this.hierarchies.hasParent(groupId);
    }
}
