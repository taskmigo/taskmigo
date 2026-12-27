package io.taskmigo.web.api.v0.testing;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;

/// Test fixture that assigns Statements directly to a User. The public API no longer exposes this operation.
public final class DirectStatements {

    private DirectStatements() {}

    /// Replaces the complete set of Statements directly assigned to the User.
    public static void replace(SubjectGrantAssignmentService grants, UUID userId, Collection<UUID> statementIds) {
        grants.setStatements(AccessScope.INSTANCE, IdentitySubjects.user(userId), Set.copyOf(statementIds));
    }
}
