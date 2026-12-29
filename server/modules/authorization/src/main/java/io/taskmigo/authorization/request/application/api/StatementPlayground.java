package io.taskmigo.authorization.request.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AssumedAccess;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.ui.UiResource;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Evaluates hypothetical requests with the current Statements, with and without a draft Statement.
///
/// It decides exactly like the live authorization and also reports which Statements decided and where they come from. It
/// never changes access.
public interface StatementPlayground {
    /// Evaluates every request once.
    ///
    /// @param draft the Statement under test, or null to evaluate only the current Statements
    Run run(@Nullable Draft draft, List<Request> requests);

    /// A Statement that is not stored.
    ///
    /// @param method the method of the API it targets, or null for a UI Statement
    /// @param path the path of the API it targets, or null for a UI Statement
    /// @param applicability where it would count
    /// @param roleIds the Roles that would hold it; when empty, every tested user has it
    /// @param resource the parts of the user interface it targets, for a Statement of UI scope
    record Draft(
        Effect effect,
        Scope scope,
        @Nullable String method,
        @Nullable String path,
        String policy,
        Applicability applicability,
        Set<UUID> roleIds,
        @Nullable String resource
    ) {
        public Draft {
            roleIds = Set.copyOf(roleIds);
        }

        /// Defines a draft that targets an API.
        public Draft(
            Effect effect,
            Scope scope,
            String method,
            String path,
            String policy,
            Applicability applicability,
            Set<UUID> roleIds
        ) {
            this(effect, scope, method, path, policy, applicability, roleIds, null);
        }
    }

    /// One hypothetical request.
    ///
    /// @param assumed what the principal is assumed to have, or null for a stored user
    /// @param resource the resource the request reaches, or null to evaluate only whether the action is permitted
    /// @param part the part of the user interface asked about, or null for a request to an API
    record Request(
        AuthorizationPrincipal principal,
        @Nullable AssumedAccess assumed,
        AuthorizationRequest action,
        @Nullable Resource resource,
        @Nullable UiResource part
    ) {
        /// Asks about a request to an API.
        public Request(
            AuthorizationPrincipal principal,
            @Nullable AssumedAccess assumed,
            AuthorizationRequest action,
            @Nullable Resource resource
        ) {
            this(principal, assumed, action, resource, null);
        }

        /// Asks whether a screen shows a part of the user interface, which is decided without any API request.
        public static Request ofPart(
            AuthorizationPrincipal principal,
            @Nullable AssumedAccess assumed,
            AccessScope accessScope,
            UiResource part
        ) {
            AuthorizationRequest none = new AuthorizationRequest("", "", Map.of()).in(accessScope);
            return new Request(principal, assumed, none, null, part);
        }
    }

    /// A hypothetical resource with untyped attribute values.
    record Resource(QuerySchemaView schema, QueryFieldContext context, Map<String, ?> attributes) {}

    /// The outcome of all requests, in request order.
    ///
    /// @param draftError why the draft cannot be created, or null when it is valid or absent
    /// @param statements every current Statement that a result refers to
    record Run(@Nullable String draftError, List<StatementInfo> statements, List<Result> results) {
        public Run {
            statements = List.copyOf(statements);
            results = List.copyOf(results);
        }
    }

    /// The outcome of one request.
    ///
    /// @param problems attributes that prevent a decision; without them {@code current} is present
    /// @param current the decision of the current Statements
    /// @param withDraft the decision with the draft added, or null when there is no valid draft
    /// @param draftReach whether the draft took part, or null when there is no valid draft
    /// @param statements every Statement whose target covers the request or part
    record Result(
        List<AttributeProblem> problems,
        @Nullable Decision current,
        @Nullable Decision withDraft,
        @Nullable DraftReach draftReach,
        List<Evaluation> statements
    ) {
        public Result {
            problems = List.copyOf(problems);
            statements = List.copyOf(statements);
        }
    }

    /// The decision and the stage that made it.
    record Decision(boolean allowed, Scope decidedIn) {}

    /// An attribute that prevents a decision.
    ///
    /// @param expected the type the attribute must have, or null when the resource has no such attribute
    record AttributeProblem(Kind kind, String path, @Nullable String expected) {
        /// Tells what is wrong with an attribute.
        public enum Kind {
            /// The resource has no such attribute.
            UNKNOWN,
            /// The value does not have the expected type.
            TYPE,
            /// A Statement reads this mandatory attribute, but it has no value.
            REQUIRED,
        }
    }

    /// Tells whether the draft took part in one request.
    enum DraftReach {
        EVALUATED,
        /// The user holds none of the chosen Roles.
        ROLE_NOT_HELD,
        /// The draft does not count in the access scope of the request.
        OTHER_ACCESS_SCOPE,
        /// The target of the draft does not cover the request or part.
        TARGET_MISMATCH,
    }

    /// The part one Statement had in a request.
    ///
    /// @param statementId the current Statement, or null for the draft
    /// @param comparesAbsent whether the outcome follows from comparing an attribute without a value
    /// @param error why the Statement cannot be evaluated, or null when it can
    record Evaluation(
        @Nullable UUID statementId,
        Outcome outcome,
        boolean comparesAbsent,
        @Nullable String error,
        boolean decidesCurrent,
        boolean decidesWithDraft,
        List<StatementSource> sources
    ) {
        public Evaluation {
            Objects.requireNonNull(outcome);
            sources = List.copyOf(sources);
        }
    }

    /// What one Statement says about a request.
    enum Outcome {
        ALLOWS,
        DENIES,
        DOES_NOT_MATCH,
        /// The Statement cannot be evaluated, which denies the request.
        FAILS,
    }
}
