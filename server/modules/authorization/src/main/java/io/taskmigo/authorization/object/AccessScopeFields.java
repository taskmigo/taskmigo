package io.taskmigo.authorization.object;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.query.QueryFieldContext;

/// Finds the runtime fields that Object Statements can name in an access scope, such as the Ticket Fields of an
/// Organization.
///
/// A Statement is compiled for the access scope in which a request is decided, so a policy about a field that this
/// access scope does not have refuses access there.
@FunctionalInterface
public interface AccessScopeFields {
    /// No access scope has fields of its own.
    AccessScopeFields NONE = _ -> QueryFieldContext.empty();

    /// Reads the fields as they are now.
    QueryFieldContext in(AccessScope accessScope);
}
