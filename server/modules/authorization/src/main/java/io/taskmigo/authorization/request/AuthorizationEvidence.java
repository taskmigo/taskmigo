package io.taskmigo.authorization.request;

import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.query.QueryFieldContext;
import java.util.List;

/// Keeps what one request decision was based on, so it can be explained afterwards.
///
/// @param statements every Statement of the user that counts in the access scope of the request, including those that do not cover the request
/// @param fields the runtime fields that Object Statements could name in the access scope of the request
/// @param functions answers the functions of a condition as it did for the decision
public record AuthorizationEvidence(
    AuthorizationPrincipal principal,
    AuthorizationRequest request,
    List<StatementInfo> statements,
    boolean granted,
    QueryFieldContext fields,
    ConditionFunctions functions
) {
    public AuthorizationEvidence {
        statements = List.copyOf(statements);
    }
}
