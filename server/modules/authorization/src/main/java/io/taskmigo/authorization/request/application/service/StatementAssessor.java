package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation.ResourceReading;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation.Truth;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation.Verdict;
import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Decision;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Outcome;
import io.taskmigo.authorization.request.application.model.StatementExecutionArtifact;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.query.QueryFieldContext;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/// Explains what each Statement says about a request, with the compilation, evaluation and precedence rules of the live
/// authorization.
///
/// The live authorization stops as soon as the result is known. The assessor evaluates every Statement, so people can
/// see all of them.
public final class StatementAssessor {

    private final StatementArtifactFactory artifacts;
    private final ObjectAuthorizationSimulation objects;

    public StatementAssessor(StatementArtifactFactory artifacts, ObjectAuthorizationSimulation objects) {
        this.artifacts = artifacts;
        this.objects = objects;
    }

    /// Evaluates one Statement, or returns null when its target does not cover the request, it needs a resource that is
    /// not given, or it is about delegation, which only a real change can answer.
    ///
    /// @param fields the runtime fields in the access scope of the request
    /// @param compiled the policies compiled so far with these fields, for callers that evaluate the same Statements many times
    /// @param missing receives every mandatory attribute that a policy reads and the resource does not have
    public @Nullable Assessment assess(
        StatementInfo statement,
        List<StatementSource> sources,
        String method,
        String path,
        QueryFieldContext fields,
        Map<StatementInfo, Compiled> compiled,
        RequestConditions conditions,
        @Nullable ResourceReading reading,
        Set<String> missing
    ) {
        Compiled policy;
        try {
            if (statement.scope() == Scope.DELEGATION || !StatementArtifactFactory.covers(statement, method, path)) {
                return null;
            }
            policy = compiled.computeIfAbsent(statement, key -> this.compile(key, fields));
        } catch (AuthorizationException exception) {
            policy = new Compiled(null, exception.getMessage());
        }
        StatementExecutionArtifact artifact = policy.artifact();
        if (artifact == null) {
            // The live authorization compiles every matching Statement first, so one that fails denies the action.
            return new Assessment(statement, sources, Scope.REQUEST, Outcome.FAILS, false, Set.of(), policy.error());
        }
        if (statement.scope() == Scope.REQUEST) {
            Outcome outcome = switch (conditions.evaluate(artifact)) {
                case MATCHES -> matched(statement);
                case DOES_NOT_MATCH -> Outcome.DOES_NOT_MATCH;
                case ERROR -> Outcome.FAILS;
            };
            String error = outcome == Outcome.FAILS ? "The condition cannot be evaluated for this request" : null;
            return new Assessment(statement, sources, Scope.REQUEST, outcome, false, Set.of(), error);
        }
        if (reading == null) {
            return null;
        }
        Verdict verdict = this.objects.evaluate(artifact.policy(), conditions.roots(), reading.resource());
        missing.addAll(verdict.missing());
        if (verdict.error() != null) {
            return new Assessment(statement, sources, Scope.OBJECT, Outcome.FAILS, false, Set.of(), verdict.error());
        }
        boolean unknown = verdict.truth() == Truth.UNKNOWN;
        // The database keeps a resource only when no Deny is true or unknown.
        boolean matches = verdict.truth() == Truth.TRUE || (unknown && statement.effect() == Effect.DENY);
        return new Assessment(
            statement,
            sources,
            Scope.OBJECT,
            matches ? matched(statement) : Outcome.DOES_NOT_MATCH,
            unknown,
            verdict.compared(),
            null
        );
    }

    /// Compiles a Statement once for all requests with the same fields, because each of them reads the same policy.
    private Compiled compile(StatementInfo statement, QueryFieldContext fields) {
        try {
            return new Compiled(this.artifacts.build(statement, fields), null);
        } catch (AuthorizationException exception) {
            return new Compiled(null, exception.getMessage());
        }
    }

    private static Outcome matched(StatementInfo statement) {
        return statement.effect() == Effect.ALLOW ? Outcome.ALLOWS : Outcome.DENIES;
    }

    /// An executable policy, or the reason why there is none.
    public record Compiled(@Nullable StatementExecutionArtifact artifact, @Nullable String error) {}

    /// What one Statement says about a request, and the stage in which it says it.
    public record Assessment(
        StatementInfo statement,
        List<StatementSource> sources,
        Scope stage,
        Outcome outcome,
        boolean comparesAbsent,
        Set<String> comparedAttributes,
        @Nullable String error
    ) {}

    /// The decision about one request and the outcomes that produced it.
    public record Ruling(Decision decision, @Nullable Outcome deciding, Scope stage) {
        /// Decides about the action, and then about the resource when there is one.
        public static Ruling of(List<Assessment> assessments, boolean withResource) {
            Ruling action = of(assessments, Scope.REQUEST);
            return action.decision().allowed() && withResource ? of(assessments, Scope.OBJECT) : action;
        }

        /// Decides one stage with the Statements that speak about it.
        public static Ruling of(List<Assessment> assessments, Scope stage) {
            // A failure and a matching Deny both deny; a failure stops the live authorization first.
            for (Outcome outcome : List.of(Outcome.FAILS, Outcome.DENIES, Outcome.ALLOWS)) {
                if (assessments.stream().anyMatch(each -> each.stage() == stage && each.outcome() == outcome)) {
                    return new Ruling(new Decision(outcome == Outcome.ALLOWS, stage), outcome, stage);
                }
            }
            return new Ruling(new Decision(false, stage), null, stage);
        }

        public boolean isDecidedBy(Assessment assessment) {
            return assessment.stage() == this.stage && assessment.outcome() == this.deciding;
        }
    }
}
