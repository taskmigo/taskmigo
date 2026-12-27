package io.taskmigo.authorization.subject.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.subject.SubjectRef;
import java.util.Collection;
import java.util.UUID;

/// Replaces direct Access Control grants for an opaque subject.
public interface SubjectGrantAssignmentService {
    /// Replaces the subject's direct Role grants in one access scope after validating every referenced Role. Grants in
    /// other access scopes stay.
    void setRoles(AccessScope accessScope, SubjectRef subject, Collection<UUID> roleIds);

    /// Replaces the subject's direct Statement grants in one access scope after validating every referenced Statement.
    void setStatements(AccessScope accessScope, SubjectRef subject, Collection<UUID> statementIds);

    /// Removes every direct grant of the subject in every access scope.
    void removeAll(SubjectRef subject);
}
