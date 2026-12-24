package io.taskmigo.authorization.log;

/// Tells what Object Statements were applied to.
public enum ObjectState {
    /// They were not consulted.
    NONE,
    /// They filtered a collection.
    COLLECTION,
    /// They were evaluated against one object.
    FOUND,
    /// The addressed object does not exist.
    MISSING,
}
