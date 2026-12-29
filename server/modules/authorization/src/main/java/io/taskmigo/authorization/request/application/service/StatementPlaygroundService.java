package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.embeddedlanguage.AuthorizationEmbeddedLanguageSchemas;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation.InvalidAttribute;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation.ResourceReading;
import io.taskmigo.authorization.request.AssumedAccess;
import io.taskmigo.authorization.request.ConditionFunctions;
import io.taskmigo.authorization.request.application.api.StatementPlayground;
import io.taskmigo.authorization.request.application.api.StatementPlayground.AttributeProblem.Kind;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver.Resolution;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver.SourcedStatement;
import io.taskmigo.authorization.request.application.service.StatementAssessor.Assessment;
import io.taskmigo.authorization.request.application.service.StatementAssessor.Compiled;
import io.taskmigo.authorization.request.application.service.StatementAssessor.Ruling;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.language.FunctionCalls;
import io.taskmigo.query.QueryFieldContext;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/// Evaluates hypothetical requests with the compilation, evaluation and precedence rules of the live authorization.
public final class StatementPlaygroundService implements StatementPlayground {

    /// The draft has no identity of its own, so it borrows one that no stored Statement can have.
    private static final UUID DRAFT_ID = new UUID(0L, 0L);

    private final EffectiveStatementSourceResolver effective;
    private final StatementArtifactFactory artifacts;
    private final StatementAssessor assessor;
    private final ObjectAuthorizationSimulation objects;
    private final StatementService statements;
    private final EffectiveRoleResolver roles;

    public StatementPlaygroundService(
        EffectiveStatementSourceResolver effective,
        StatementArtifactFactory artifacts,
        ObjectAuthorizationSimulation objects,
        StatementService statements,
        EffectiveRoleResolver roles
    ) {
        this.effective = effective;
        this.artifacts = artifacts;
        this.assessor = new StatementAssessor(artifacts, objects);
        this.objects = objects;
        this.statements = statements;
        this.roles = roles;
    }

    @Override
    public Run run(@Nullable Draft draft, List<Request> requests) {
        String draftError = draft == null ? null : this.error(draft);
        Draft valid = draftError == null ? draft : null;
        Map<Tested, Resolution> byUser = new HashMap<>();
        Map<AccessScope, Policies> policies = new HashMap<>();
        Map<UUID, StatementInfo> referenced = new LinkedHashMap<>();
        List<Result> results = new ArrayList<>();
        for (Request request : requests) {
            Tested tested = new Tested(request.action().accessScope(), request.principal().id(), request.assumed());
            Resolution resolution = byUser.computeIfAbsent(tested, user ->
                this.effective.resolve(
                    user.accessScope(),
                    user.id(),
                    user.assumed(),
                    valid == null ? Set.of() : valid.roleIds()
                )
            );
            Result result = this.evaluate(
                valid,
                request,
                resolution,
                policies.computeIfAbsent(request.action().accessScope(), scope ->
                    new Policies(this.artifacts.fieldsIn(scope), new HashMap<>())
                )
            );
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
        if (draft.scope() == Scope.DELEGATION) {
            return "A Statement of Delegation scope cannot be tested, because only a real change of access is judged";
        }
        try {
            this.statements.check(
                new StatementDefinition(
                    null,
                    null,
                    draft.effect(),
                    draft.scope(),
                    draft.method(),
                    draft.path(),
                    draft.policy(),
                    draft.applicability()
                )
            );
            return null;
        } catch (AuthorizationException exception) {
            return exception.getMessage();
        }
    }

    private Result evaluate(@Nullable Draft draft, Request request, Resolution resolution, Policies policies) {
        RequestConditions conditions = new RequestConditions(
            request.principal(),
            request.action(),
            this.functions(request)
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
            boolean applies = draft.applicability().covers(request.action().accessScope());
            Assessment assessment =
                held && applies
                    ? this.assessor.assess(
                          info(draft),
                          resolution.candidates(),
                          request.action().method(),
                          request.action().path(),
                          policies.fields(),
                          policies.compiled(),
                          conditions,
                          reading,
                          missing
                      )
                    : null;
            if (assessment != null) {
                assessments.add(assessment);
            }
            reach = !held
                ? DraftReach.ROLE_NOT_HELD
                : !applies
                  ? DraftReach.OTHER_ACCESS_SCOPE
                  : assessment == null
                    ? DraftReach.TARGET_MISMATCH
                    : DraftReach.EVALUATED;
        }
        for (SourcedStatement sourced : resolution.statements()) {
            Assessment assessment = this.assessor.assess(
                sourced.statement(),
                sourced.sources(),
                request.action().method(),
                request.action().path(),
                policies.fields(),
                policies.compiled(),
                conditions,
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
            assessments
                .stream()
                .filter(assessment -> !isDraft(assessment))
                .toList(),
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
                .map(assessment -> publish(assessment, current, withDraft))
                .toList()
        );
    }

    /// Answers functions about stored data, except about a made-up user, who has only what the input assumes.
    private ConditionFunctions functions(Request request) {
        AssumedAccess assumed = request.assumed();
        ConditionFunctions stored = new RoleFunctions(this.roles);
        if (assumed == null) {
            return stored;
        }
        List<Object> madeUp = List.of(List.of(request.principal().id().toString()));
        return owner -> {
            FunctionCalls others = stored.of(owner);
            return (String name, List<@Nullable Object> arguments) ->
                name.equals(AuthorizationEmbeddedLanguageSchemas.ROLES_OF_USERS) && arguments.equals(madeUp)
                    ? Stream.concat(
                          this.roles.ofRoles(owner, assumed.roleIds()).stream(),
                          this.roles.ofGroups(owner, assumed.groupIds()).stream()
                      )
                          .distinct()
                          .toList()
                    : others.call(name, arguments);
        };
    }

    private static StatementInfo info(Draft draft) {
        return new StatementInfo(
            DRAFT_ID,
            "draft",
            null,
            draft.effect(),
            draft.scope(),
            new TargetInfo(new ApiInfo(draft.method(), draft.path())),
            draft.policy(),
            AccessScope.INSTANCE,
            draft.applicability()
        );
    }

    /// The policies compiled so far in one access scope, with the runtime fields they can name there.
    private record Policies(QueryFieldContext fields, Map<StatementInfo, Compiled> compiled) {}

    private record Tested(AccessScope accessScope, UUID id, @Nullable AssumedAccess assumed) {}

    private static boolean isDraft(Assessment assessment) {
        return assessment.statement().id().equals(DRAFT_ID);
    }

    private static Evaluation publish(Assessment assessment, Ruling current, @Nullable Ruling withDraft) {
        return new Evaluation(
            isDraft(assessment) ? null : assessment.statement().id(),
            assessment.outcome(),
            assessment.comparesAbsent(),
            assessment.error(),
            !isDraft(assessment) && current.isDecidedBy(assessment),
            withDraft != null && withDraft.isDecidedBy(assessment),
            assessment.sources()
        );
    }
}
