package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation.InvalidAttribute;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation.ResourceReading;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation.Truth;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation.Verdict;
import io.taskmigo.authorization.request.AssumedAccess;
import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.request.application.api.StatementPlayground;
import io.taskmigo.authorization.request.application.api.StatementPlayground.AttributeProblem.Kind;
import io.taskmigo.authorization.request.application.model.StatementExecutionArtifact;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver.Resolution;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver.SourcedStatement;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.authorization.statement.application.api.StatementService;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.function.Predicate;
import org.jspecify.annotations.Nullable;

/// Evaluates hypothetical requests with the compilation, evaluation and precedence rules of the live authorization.
public final class StatementPlaygroundService implements StatementPlayground {

    /// The draft has no identity of its own, so it borrows one that no stored Statement can have.
    private static final UUID DRAFT_ID = new UUID(0L, 0L);

    private final EffectiveStatementSourceResolver effective;
    private final StatementArtifactFactory artifacts;
    private final ObjectAuthorizationSimulation objects;
    private final StatementService statements;

    public StatementPlaygroundService(
        EffectiveStatementSourceResolver effective,
        StatementArtifactFactory artifacts,
        ObjectAuthorizationSimulation objects,
        StatementService statements
    ) {
        this.effective = effective;
        this.artifacts = artifacts;
        this.objects = objects;
        this.statements = statements;
    }

    @Override
    public Run run(@Nullable Draft draft, List<Request> requests) {
        String draftError = draft == null ? null : this.error(draft);
        Draft valid = draftError == null ? draft : null;
        Map<Tested, Resolution> byUser = new HashMap<>();
        Map<UUID, Compiled> compiled = new HashMap<>();
        Map<UUID, StatementInfo> referenced = new LinkedHashMap<>();
        List<Result> results = new ArrayList<>();
        for (Request request : requests) {
            Tested tested = new Tested(request.principal().id(), request.assumed());
            Resolution resolution = byUser.computeIfAbsent(tested, user ->
                this.effective.resolve(user.id(), user.assumed(), valid == null ? Set.of() : valid.roleIds())
            );
            Result result = this.evaluate(valid, request, resolution, compiled);
            results.add(result);
            Set<@Nullable UUID> used = new HashSet<>();
            result.statements().forEach(evaluation -> used.add(evaluation.statementId()));
            for (SourcedStatement sourced : resolution.statements()) {
                if (used.contains(sourced.statement().id())) {
                    referenced.put(sourced.statement().id(), sourced.statement());
                }
            }
        }
        return new Run(draftError, List.copyOf(referenced.values()), results);
    }

    private @Nullable String error(Draft draft) {
        try {
            this.statements.check(draft.effect(), draft.scope(), draft.method(), draft.path(), draft.policy());
            return null;
        } catch (AuthorizationException exception) {
            return exception.getMessage();
        }
    }

    private Result evaluate(
        @Nullable Draft draft,
        Request request,
        Resolution resolution,
        Map<UUID, Compiled> compiled
    ) {
        Map<String, ?> roots = Map.of(
            "principal",
            Map.of("id", request.principal().id().toString(), "username", request.principal().username()),
            "request",
            Map.of("method", request.method(), "path", request.path(), "pathVariables", Map.of())
        );
        ResourceReading reading =
            request.resource() == null
                ? null
                : this.objects.read(
                      request.resource().schema(),
                      request.resource().context(),
                      request.resource().attributes()
                  );
        List<AttributeProblem> problems = new ArrayList<>();
        if (reading != null) {
            for (InvalidAttribute invalid : reading.invalid()) {
                Kind kind = invalid.expected() == null ? Kind.UNKNOWN : Kind.TYPE;
                problems.add(new AttributeProblem(kind, invalid.path(), invalid.expected()));
            }
        }

        List<Assessment> assessments = new ArrayList<>();
        Set<String> missing = new TreeSet<>();
        DraftReach reach = null;
        if (draft != null) {
            boolean held = draft.roleIds().isEmpty() || !resolution.candidates().isEmpty();
            Assessment assessment = held
                ? this.assess(info(draft), resolution.candidates(), request, compiled, roots, reading, missing)
                : null;
            if (assessment != null) {
                assessments.add(assessment);
            }
            reach = !held
                ? DraftReach.ROLE_NOT_HELD
                : assessment == null
                  ? DraftReach.TARGET_MISMATCH
                  : DraftReach.EVALUATED;
        }
        for (SourcedStatement sourced : resolution.statements()) {
            Assessment assessment = this.assess(
                sourced.statement(),
                sourced.sources(),
                request,
                compiled,
                roots,
                reading,
                missing
            );
            if (assessment != null) {
                assessments.add(assessment);
            }
        }
        problems.forEach(problem -> missing.remove(problem.path()));
        missing.forEach(path -> problems.add(new AttributeProblem(Kind.REQUIRED, path, null)));
        if (!problems.isEmpty()) {
            return new Result(problems, null, null, reach, List.of());
        }

        boolean withResource = reading != null;
        Ruling current = Ruling.of(
            assessments.stream().filter(Predicate.not(Assessment::draft)).toList(),
            withResource
        );
        Ruling withDraft = draft == null ? null : Ruling.of(assessments, withResource);
        return new Result(
            List.of(),
            current.decision(),
            withDraft == null ? null : withDraft.decision(),
            reach,
            assessments
                .stream()
                .map(assessment -> assessment.publish(current, withDraft))
                .toList()
        );
    }

    /// Compiles a Statement once for a whole run, because every input reads the same policy.
    private Compiled compile(StatementInfo statement) {
        try {
            return new Compiled(this.artifacts.build(statement), null);
        } catch (AuthorizationException exception) {
            return new Compiled(null, exception.getMessage());
        }
    }

    /// Evaluates one Statement, or returns null when its target does not cover the request.
    private @Nullable Assessment assess(
        StatementInfo statement,
        List<StatementSource> sources,
        Request request,
        Map<UUID, Compiled> compiled,
        Map<String, ?> roots,
        @Nullable ResourceReading reading,
        Set<String> missing
    ) {
        Compiled policy;
        try {
            if (!StatementArtifactFactory.covers(statement, request.method(), request.path())) {
                return null;
            }
            policy = compiled.computeIfAbsent(statement.id(), _ -> this.compile(statement));
        } catch (AuthorizationException exception) {
            policy = new Compiled(null, exception.getMessage());
        }
        StatementExecutionArtifact artifact = policy.artifact();
        if (artifact == null) {
            // The live authorization compiles every matching Statement first, so one that fails denies the action.
            return new Assessment(statement, sources, Scope.REQUEST, Outcome.FAILS, false, policy.error());
        }
        if (statement.scope() == Scope.REQUEST) {
            Outcome outcome = switch (RequestAuthorizationService.evaluate(artifact.policy(), roots)) {
                case MATCHES -> matched(statement);
                case DOES_NOT_MATCH -> Outcome.DOES_NOT_MATCH;
                case ERROR -> Outcome.FAILS;
            };
            String error = outcome == Outcome.FAILS ? "The condition cannot be evaluated for this request" : null;
            return new Assessment(statement, sources, Scope.REQUEST, outcome, false, error);
        }
        if (reading == null) {
            return null;
        }
        Verdict verdict = this.objects.evaluate(artifact.policy(), roots, reading.resource());
        missing.addAll(verdict.missing());
        if (verdict.error() != null) {
            return new Assessment(statement, sources, Scope.OBJECT, Outcome.FAILS, false, verdict.error());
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
            null
        );
    }

    private static Outcome matched(StatementInfo statement) {
        return statement.effect() == Effect.ALLOW ? Outcome.ALLOWS : Outcome.DENIES;
    }

    private static StatementInfo info(Draft draft) {
        return new StatementInfo(
            DRAFT_ID,
            "draft",
            null,
            draft.effect(),
            draft.scope(),
            new TargetInfo(new ApiInfo(draft.method(), draft.path())),
            draft.policy()
        );
    }

    private record Compiled(@Nullable StatementExecutionArtifact artifact, @Nullable String error) {}

    private record Tested(UUID id, @Nullable AssumedAccess assumed) {}

    private record Assessment(
        StatementInfo statement,
        List<StatementSource> sources,
        Scope stage,
        Outcome outcome,
        boolean comparesAbsent,
        @Nullable String error
    ) {
        boolean draft() {
            return this.statement.id().equals(DRAFT_ID);
        }

        Evaluation publish(Ruling current, @Nullable Ruling withDraft) {
            return new Evaluation(
                this.draft() ? null : this.statement.id(),
                this.outcome,
                this.comparesAbsent,
                this.error,
                !this.draft() && current.isDecidedBy(this),
                withDraft != null && withDraft.isDecidedBy(this),
                this.sources
            );
        }
    }

    /// The decision about one request and the outcomes that produced it.
    private record Ruling(Decision decision, @Nullable Outcome deciding, Scope stage) {
        static Ruling of(List<Assessment> assessments, boolean withResource) {
            Ruling action = of(assessments, Scope.REQUEST);
            return action.decision().allowed() && withResource ? of(assessments, Scope.OBJECT) : action;
        }

        private static Ruling of(List<Assessment> assessments, Scope stage) {
            // A failure and a matching Deny both deny; a failure stops the live authorization first.
            for (Outcome outcome : List.of(Outcome.FAILS, Outcome.DENIES, Outcome.ALLOWS)) {
                if (assessments.stream().anyMatch(each -> each.stage() == stage && each.outcome() == outcome)) {
                    return new Ruling(new Decision(outcome == Outcome.ALLOWS, stage), outcome, stage);
                }
            }
            return new Ruling(new Decision(false, stage), null, stage);
        }

        boolean isDecidedBy(Assessment assessment) {
            return assessment.stage() == this.stage && assessment.outcome() == this.deciding;
        }
    }
}
