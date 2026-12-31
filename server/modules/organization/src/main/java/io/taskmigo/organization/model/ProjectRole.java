package io.taskmigo.organization.model;

/// How an Organization takes part in a Project.
public enum ProjectRole {
    /// Manages the name, the status and which Organizations take part.
    OWNER,
    /// Takes part and manages none of the Project.
    CONTRIBUTOR,
}
