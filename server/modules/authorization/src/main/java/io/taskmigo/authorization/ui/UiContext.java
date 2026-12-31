package io.taskmigo.authorization.ui;

/// Says whether a protected part of the user interface is about the Instance, the selected Organization, the selected
/// Project, or the work of either of the last two.
public enum UiContext {
    INSTANCE,
    ORGANIZATION,
    PROJECT,
    /// The work of the selected Organization or Project, whose pages are the same in both.
    WORK,
}
