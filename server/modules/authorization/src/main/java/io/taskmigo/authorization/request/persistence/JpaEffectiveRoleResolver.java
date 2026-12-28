package io.taskmigo.authorization.request.persistence;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.role.application.RoleEffectiveStatementRepository;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.SubjectGrantRepository;
import io.taskmigo.authorization.subject.application.resolution.EffectiveSubjectResolver;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Resolves effective Roles from the same grants and hierarchies as {@link JpaEffectiveStatementResolver}.
///
/// Whoever sends a request chooses the Groups and Roles in it, also without any access, so a long list must not cost a
/// query for each of them.
@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, propagation = Propagation.REQUIRES_NEW)
public class JpaEffectiveRoleResolver implements EffectiveRoleResolver {

    private final EffectiveSubjectResolver subjects;
    private final SubjectGrantRepository grants;
    private final RoleEffectiveStatementRepository roles;

    JpaEffectiveRoleResolver(
        EffectiveSubjectResolver subjects,
        SubjectGrantRepository grants,
        RoleEffectiveStatementRepository roles
    ) {
        this.subjects = subjects;
        this.grants = grants;
        this.roles = roles;
    }

    @Override
    public List<String> ofUsers(AccessScope owner, Collection<UUID> userIds) {
        return this.granted(
            owner,
            Set.copyOf(userIds)
                .stream()
                .flatMap(id -> this.subjects.resolve(id).stream())
                .collect(Collectors.toSet())
        );
    }

    @Override
    public List<String> ofGroups(AccessScope owner, AccessScope requested, Collection<UUID> groupIds) {
        // #697: An unknown Group must not look like one without Roles, or a Deny would let the request pass.
        if (!this.subjects.containsGroups(Set.copyOf(List.of(owner, requested)), groupIds)) {
            throw new AuthorizationException("One or more Groups do not exist");
        }
        return this.granted(owner, this.subjects.expandGroups(groupIds));
    }

    @Override
    public List<String> ofRoles(AccessScope owner, AccessScope requested, Collection<UUID> roleIds) {
        // #697: An unknown Role must not look like one that brings nothing, or a Deny would let the request pass.
        if (!this.roles.containsAll(Set.copyOf(List.of(owner, requested)), roleIds)) {
            throw new AuthorizationException("One or more Roles do not exist");
        }
        return this.codes(owner, roleIds);
    }

    private List<String> granted(AccessScope owner, Set<SubjectRef> effective) {
        return this.codes(owner, this.grants.roleIdsOf(effective));
    }

    private List<String> codes(AccessScope owner, Collection<UUID> roleIds) {
        return this.roles.codesForRoles(owner, roleIds).stream().sorted().toList();
    }
}
