package io.taskmigo.authorization.log.application;

import io.taskmigo.authorization.log.RecordedRequest.Header;
import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.request.StatementSource.Grant;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Outcome;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// One explained and masked request.
///
/// @param decidedIn the scope whose Statements decided
/// @param objectId the one object that the request addressed, or null when there was none
/// @param objectValues the attributes that a Statement compared, by logical path
/// @param evaluations every Statement that took part; the others of {@code access} did not
public record AclLogEntry(
    UUID requestId,
    Instant occurredAt,
    Actor actor,
    Access access,
    String method,
    String path,
    int status,
    boolean allowed,
    Scope decidedIn,
    ObjectState objectState,
    @Nullable UUID objectId,
    Map<String, @Nullable Object> objectValues,
    List<Evaluation> evaluations,
    Exchange exchange
) {
    /// The user as they were at the time of the request. The names are null once personal data was erased.
    public record Actor(UUID id, @Nullable String username, @Nullable String name) {}

    /// What the user held at the time of the request.
    public record Access(List<Grant> roles, List<Grant> groups, List<HeldStatement> statements) {}

    /// An effective Statement with every path that gives it to the user.
    public record HeldStatement(StatementInfo statement, List<StatementSource> sources) {}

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

    /// The part one Statement had in the decision.
    ///
    /// @param outcome what the Statement said, or null when it filtered a collection object by object
    /// @param comparesAbsent whether the outcome follows from comparing an attribute without a value
    /// @param decides whether the Statement decided the result
    public record Evaluation(
        StatementInfo statement,
        @Nullable Outcome outcome,
        boolean comparesAbsent,
        @Nullable String error,
        boolean decides
    ) {}

    /// The masked HTTP side of the request.
    public record Exchange(
        String url,
        List<Header> requestHeaders,
        @Nullable String cookies,
        @Nullable Object body,
        List<Header> responseHeaders
    ) {}
}
