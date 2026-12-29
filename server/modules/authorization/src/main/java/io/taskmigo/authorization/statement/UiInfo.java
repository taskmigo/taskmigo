package io.taskmigo.authorization.statement;

/// Describes the parts of the user interface that a Statement of UI scope selects.
///
/// `resource` is the name of a part, in which a whole name between dots may be `*`.
public record UiInfo(String resource) {}
