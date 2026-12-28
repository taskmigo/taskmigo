package io.taskmigo.authorization.subject.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.domain.SubjectGrants;
import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/// Persists direct Subject grants without exposing binding-table mechanics.
public interface SubjectGrantRepository {
    /// Returns the direct grants of the subject in every access scope.
    SubjectGrants load(SubjectRef subject);

    /// Returns the direct grants of the subject in one access scope.
    SubjectGrants load(AccessScope accessScope, SubjectRef subject);

    /// Returns the Roles that any of the subjects has directly.
    Set<UUID> roleIdsOf(Collection<SubjectRef> subjects);

    /// Returns the direct Roles of the access scope by the identity of each subject of the type that has any.
    Map<UUID, Set<UUID>> roleIdsBySubject(AccessScope accessScope, String subjectType);

    /// Returns whether any subject has the Role directly.
    boolean anySubjectHasRole(UUID roleId);

    /// Returns whether any subject has the Statement directly.
    boolean anySubjectHasStatement(UUID statementId);

    /// Replaces the direct Role grants in one access scope with Roles of that access scope.
    void replaceRoles(AccessScope accessScope, SubjectRef subject, Set<UUID> roleIds);

    /// Replaces the direct Statement grants in one access scope with Statements of that access scope.
    void replaceStatements(AccessScope accessScope, SubjectRef subject, Set<UUID> statementIds);

    void removeAll(SubjectRef subject);
}
