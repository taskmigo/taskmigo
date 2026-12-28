package io.taskmigo.authorization.subject.application.resolution;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.subject.SubjectRef;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;

/// Resolves transitive authorization subjects while Access Control remains independent from subject owners.
public interface EffectiveSubjectResolver {
    /// Returns the principal subject and every transitive subject that contributes authorization grants.
    Set<SubjectRef> resolve(UUID principalId);

    /// Expands one opaque subject to itself and every transitive subject that contributes authorization grants.
    Set<SubjectRef> expand(SubjectRef subject);

    /// Returns the given Groups and every Group whose grants their members get. An unknown Group is left out, and the
    /// work does not grow with the number of Groups.
    Set<SubjectRef> expandGroups(Collection<UUID> groupIds);

    /// Returns whether every given Group exists in one of the access scopes.
    boolean containsGroups(Set<AccessScope> accessScopes, Collection<UUID> groupIds);

    /// Returns whether another subject gets the grants of the Group, as a member or as a Group that has it.
    boolean isGroupUsed(UUID groupId);
}
