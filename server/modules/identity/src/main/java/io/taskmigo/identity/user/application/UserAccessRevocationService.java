package io.taskmigo.identity.user.application;

import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.identity.affiliation.application.internal.AffiliationCleanupService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.membership.application.internal.MembershipCleanupService;
import io.taskmigo.identity.user.domain.User;

/// Revokes all active access that a User has directly, in every access scope, without treating deletion cleanup as a normal User mutation.
public final class UserAccessRevocationService {

    private final SubjectGrantQueryService grantQueries;
    private final SubjectGrantAssignmentService grantAssignments;
    private final MembershipCleanupService memberships;
    private final UserSessionStore sessions;
    private final AffiliationCleanupService affiliations;

    public UserAccessRevocationService(
        SubjectGrantQueryService grantQueries,
        SubjectGrantAssignmentService grantAssignments,
        MembershipCleanupService memberships,
        UserSessionStore sessions,
        AffiliationCleanupService affiliations
    ) {
        this.grantQueries = grantQueries;
        this.grantAssignments = grantAssignments;
        this.memberships = memberships;
        this.sessions = sessions;
        this.affiliations = affiliations;
    }

    public UserAccessRevocation revoke(User user) {
        SubjectRef subject = IdentitySubjects.user(user.id());
        boolean roles = !this.grantQueries.roleIds(subject).isEmpty();
        boolean statements = !this.grantQueries.statementIds(subject).isEmpty();
        boolean sessions = this.sessions.revoke(user.id(), user.username().value());

        this.grantAssignments.removeAll(subject);
        boolean groups = this.memberships.removeAllForUser(user.id());
        this.affiliations.endAllForUser(user.id());

        return new UserAccessRevocation(roles, statements, groups, sessions);
    }
}
