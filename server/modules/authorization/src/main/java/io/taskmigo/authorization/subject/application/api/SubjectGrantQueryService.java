package io.taskmigo.authorization.subject.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.subject.SubjectRef;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/// Reads direct Access Control grants for an opaque subject.
public interface SubjectGrantQueryService {
    /// Returns the Roles that are granted directly in one access scope.
    Set<UUID> roleIds(AccessScope accessScope, SubjectRef subject);

    /// Returns the Roles that are granted directly in any access scope.
    Set<UUID> roleIds(SubjectRef subject);

    /// Returns the Roles of one access scope that are granted directly, by the identity of each subject of the type that
    /// has any.
    Map<UUID, Set<UUID>> roleIdsBySubject(AccessScope accessScope, String subjectType);

    /// Returns the directly granted Statement identifiers.
    Set<UUID> statementIds(SubjectRef subject);

    /// Returns the Statements that are granted directly in one access scope.
    Set<UUID> statementIds(AccessScope accessScope, SubjectRef subject);
}
