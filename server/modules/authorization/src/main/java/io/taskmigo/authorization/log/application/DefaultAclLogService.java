package io.taskmigo.authorization.log.application;

import io.taskmigo.authorization.log.AclLogDetail;
import io.taskmigo.authorization.log.AclLogDetail.StatementCounts;
import io.taskmigo.authorization.log.AclLogEntryInfo;
import io.taskmigo.authorization.log.AclLogException;
import io.taskmigo.authorization.log.AclLogStatement;
import io.taskmigo.authorization.log.AclLogStatement.Result;
import io.taskmigo.authorization.log.application.AclLogQueryRepository.StoredEntry;
import io.taskmigo.authorization.log.application.AclLogQueryRepository.StoredEvaluation;
import io.taskmigo.authorization.log.application.AclLogQueryRepository.StoredStatement;
import io.taskmigo.authorization.log.application.api.AclLogService;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Outcome;
import io.taskmigo.authorization.request.application.service.StatementArtifactFactory;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Reads the ACL log and derives why a Statement did not take part, which entries do not store.
@Transactional(readOnly = true)
public class DefaultAclLogService implements AclLogService {

    private static final String EVERY_METHOD = "*";

    private final AclLogQueryRepository log;

    public DefaultAclLogService(AclLogQueryRepository log) {
        this.log = log;
    }

    @Override
    public OffsetPage<AclLogEntryInfo> list(
        int page,
        int perPage,
        ListQuerySpec<AclLogEntryInfo> query,
        ObjectAuthorizationPredicate<AclLogEntryInfo> authorization
    ) {
        return this.log.list(page, perPage, query, authorization);
    }

    @Override
    public AclLogDetail read(UUID requestId, ObjectAuthorizationPredicate<AclLogEntryInfo> authorization) {
        StoredEntry stored = this.find(requestId, authorization);
        int tookPart = stored.evaluations().size();
        return new AclLogDetail(
            stored.entry(),
            stored.roles(),
            stored.groups(),
            stored.object(),
            stored.input(),
            new StatementCounts(
                tookPart,
                stored.statements().size() - tookPart,
                (int) stored.evaluations().stream().filter(StoredEvaluation::decides).count()
            )
        );
    }

    @Override
    public OffsetPage<AclLogStatement> statements(
        UUID requestId,
        ObjectAuthorizationPredicate<AclLogEntryInfo> authorization,
        boolean tookPart,
        int page,
        int perPage,
        ListQuerySpec<AclLogStatement> query
    ) {
        StoredEntry stored = this.find(requestId, authorization);
        Map<UUID, StoredEvaluation> evaluations = byVersion(stored.evaluations(), StoredEvaluation::version);
        Map<UUID, StoredStatement> held = byVersion(
            stored
                .statements()
                .stream()
                .filter(statement -> evaluations.containsKey(statement.version()) == tookPart)
                .toList(),
            StoredStatement::version
        );
        Map<UUID, StatementInfo> contents = this.log.versions(held.keySet());
        Map<UUID, Result> results = new HashMap<>();
        contents.forEach((version, statement) ->
            results.put(version, result(stored.entry(), statement, evaluations.get(version)))
        );
        Set<UUID> deciding = contents
            .entrySet()
            .stream()
            .filter(version -> decides(stored.entry(), version.getValue(), evaluations.get(version.getKey())))
            .map(Map.Entry::getKey)
            .collect(Collectors.toSet());
        OffsetPage<UUID> versions = this.log.versions(results, deciding, page, perPage, query);
        return new OffsetPage<>(
            versions
                .items()
                .stream()
                .map(version ->
                    statement(
                        Objects.requireNonNull(held.get(version)),
                        Objects.requireNonNull(contents.get(version)),
                        Objects.requireNonNull(results.get(version)),
                        deciding.contains(version),
                        evaluations.get(version)
                    )
                )
                .toList(),
            versions.totalItems(),
            versions.totalPages()
        );
    }

    private StoredEntry find(UUID requestId, ObjectAuthorizationPredicate<AclLogEntryInfo> authorization) {
        return this.log.find(requestId, authorization).orElseThrow(() -> new AclLogException("Request not found"));
    }

    private static AclLogStatement statement(
        StoredStatement held,
        StatementInfo content,
        Result result,
        boolean decides,
        @Nullable StoredEvaluation evaluation
    ) {
        return new AclLogStatement(
            held.version(),
            content,
            result,
            decides,
            evaluation != null && evaluation.comparesAbsent(),
            evaluation == null ? null : evaluation.error(),
            held.sources()
        );
    }

    private static Result result(
        AclLogEntryInfo entry,
        StatementInfo statement,
        @Nullable StoredEvaluation evaluation
    ) {
        if (evaluation != null) {
            return tookPart(evaluation.outcome());
        }
        String method = statement.target().requiredApi().method();
        if (!method.equals(EVERY_METHOD) && !method.equals(entry.method())) {
            return Result.OTHER_METHOD;
        }
        if (!StatementArtifactFactory.covers(statement, entry.method(), entry.path())) {
            return Result.OTHER_PATH;
        }
        if (statement.scope() == Scope.DELEGATION) {
            return entry.allowed() ? Result.NO_ACCESS_GIVEN : Result.ALREADY_REFUSED;
        }
        return mayCall(entry) ? Result.NO_OBJECT : Result.ALREADY_REFUSED;
    }

    /// Entries only store what decided the final stage. The Allows that let the actor call the API, or reach the object
    /// when the access that the request gives was decided last, decided the stages before.
    private static boolean decides(
        AclLogEntryInfo entry,
        StatementInfo statement,
        @Nullable StoredEvaluation evaluation
    ) {
        if (evaluation == null) {
            return false;
        }
        boolean allowsCall = statement.scope() == Scope.REQUEST && evaluation.outcome() == Outcome.ALLOWS;
        boolean allowsObject =
            entry.decidedIn() == Scope.DELEGATION &&
            statement.scope() == Scope.OBJECT &&
            evaluation.outcome() == Outcome.ALLOWS;
        return evaluation.decides() || allowsObject || (allowsCall && mayCall(entry));
    }

    private static boolean mayCall(AclLogEntryInfo entry) {
        return entry.allowed() || entry.decidedIn() != Scope.REQUEST;
    }

    private static Result tookPart(@Nullable Outcome outcome) {
        return switch (outcome) {
            case null -> Result.FILTERS;
            case ALLOWS -> Result.ALLOWS;
            case DENIES -> Result.DENIES;
            case DOES_NOT_MATCH -> Result.DOES_NOT_MATCH;
            case FAILS -> Result.FAILS;
        };
    }

    private static <T> Map<UUID, T> byVersion(List<T> items, Function<T, UUID> version) {
        return items.stream().collect(Collectors.toMap(version, Function.identity()));
    }
}
