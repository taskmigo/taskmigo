package io.taskmigo.identity.authorization;

import io.taskmigo.authorization.subject.SubjectRef;
import java.util.UUID;

/// Maps Identity-owned resources to opaque Access Control subjects.
public final class IdentitySubjects {

    /// The type of the subject that stands for a User.
    public static final String USER = "identity:user";
    private static final String GROUP = "identity:group";

    private IdentitySubjects() {}

    /// Returns the Access Control subject for one User.
    public static SubjectRef user(UUID userId) {
        return new SubjectRef(USER, userId);
    }

    /// Returns the Access Control subject for one Group.
    public static SubjectRef group(UUID groupId) {
        return new SubjectRef(GROUP, groupId);
    }

    /// Returns whether the subject represents an Identity User.
    public static boolean isUser(SubjectRef subject) {
        return USER.equals(subject.type());
    }

    /// Returns whether the subject represents an Identity Group.
    public static boolean isGroup(SubjectRef subject) {
        return GROUP.equals(subject.type());
    }
}
