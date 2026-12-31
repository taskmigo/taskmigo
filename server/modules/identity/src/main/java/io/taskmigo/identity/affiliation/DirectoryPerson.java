package io.taskmigo.identity.affiliation;

import io.taskmigo.identity.user.UserInfo;
import java.util.List;

/// A person of a directory, once however many relationships they have.
///
/// @param direct whether the Organization of the directory itself records a membership or an engagement of them
public record DirectoryPerson(UserInfo user, boolean direct, List<DirectoryRelationship> relationships) {
    public DirectoryPerson {
        relationships = List.copyOf(relationships);
    }
}
