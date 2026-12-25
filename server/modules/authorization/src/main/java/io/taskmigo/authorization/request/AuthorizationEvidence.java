package io.taskmigo.authorization.request;

import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.language.FunctionCalls;
import java.util.List;

/// Keeps what one request decision was based on, so it can be explained afterwards.
///
/// @param statements every effective Statement of the user, including those that do not cover the request
/// @param functions answers the functions of a condition as it did for the decision
public record AuthorizationEvidence(
    AuthorizationPrincipal principal,
    AuthorizationRequest request,
    List<StatementInfo> statements,
    boolean granted,
    FunctionCalls functions
) {
    public AuthorizationEvidence {
        statements = List.copyOf(statements);
    }
}
