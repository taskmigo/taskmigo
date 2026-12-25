package io.taskmigo.authorization.subject.application;

import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.domain.SubjectGrants;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;

/// Persists direct Subject grants without exposing binding-table mechanics.
public interface SubjectGrantRepository {
    SubjectGrants load(SubjectRef subject);

    /// Returns the Roles that any of the subjects has directly.
    Set<UUID> roleIdsOf(Collection<SubjectRef> subjects);

    void saveRoles(SubjectGrants grants);

    void saveStatements(SubjectGrants grants);
}
