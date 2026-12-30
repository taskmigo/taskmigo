package io.taskmigo.authorization.log.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.log.AclLogDetail.Input;
import io.taskmigo.authorization.log.AclLogDetail.ObjectReading;
import io.taskmigo.authorization.log.AclLogEntryInfo;
import io.taskmigo.authorization.log.AclLogStatement;
import io.taskmigo.authorization.log.AclLogStatement.Result;
import io.taskmigo.authorization.log.ObjectState;
import io.taskmigo.authorization.log.application.AclLogQueryRepository.StoredEntry;
import io.taskmigo.authorization.log.application.AclLogQueryRepository.StoredEvaluation;
import io.taskmigo.authorization.log.application.AclLogQueryRepository.StoredStatement;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Outcome;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryPredicates;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.Mockito;

@Tag("requirement:AUTHORIZATION-FR-0015")
@Tag("feature/access")
class DefaultAclLogServiceUnitTest {

    private static final UUID REQUEST = new UUID(0L, 1L);
    private static final UUID VERSION = new UUID(0L, 2L);

    private final AclLogQueryRepository log = Mockito.mock();
    private final ObjectAuthorizationPredicate<AclLogEntryInfo> authorization = Mockito.mock();

    /**
     * Verifies the log derives why a Statement did not take part.
     *
     * Given: a request for one Ticket with the listed decision, and a Statement with the listed target that has no
     * recorded evaluation.
     * Expect: the first reason that applies: another method, another path, an earlier refusal, or no object.
     */
    @ParameterizedTest
    @CsvSource({
        "false, REQUEST, PATCH, /api/v0/users,      OTHER_METHOD",
        "false, REQUEST, *,     /api/v0/users,      OTHER_PATH",
        "false, REQUEST, *,     /api/v0/tickets/.*, ALREADY_REFUSED",
        "false, OBJECT,  GET,   /api/v0/tickets/.*, NO_OBJECT",
        "true,  REQUEST, GET,   /api/v0/tickets/.*, NO_OBJECT",
    })
    @DisplayName("says why a statement did not take part")
    void shouldGiveReasonWhenStatementDidNotTakePart(
        boolean allowed,
        Scope decidedIn,
        String method,
        String path,
        Result expected
    ) {
        // Arrange
        this.store(allowed, decidedIn, Scope.OBJECT, method, path, List.of());

        // Act
        AclLogStatement statement = this.only(false);

        // Assert
        assertThat(statement.result()).isEqualTo(expected);
        assertThat(statement.decides()).isFalse();
        assertThat(this.all(true)).isEmpty();
    }

    /**
     * Verifies a Statement that filtered a collection is told apart from one with an outcome.
     *
     * Given: an evaluation without an outcome.
     * Expect: the Statement took part as a filter.
     */
    @Test
    @DisplayName("reports statements that filtered a collection")
    void shouldReportFilterWhenEvaluationHasNoOutcome() {
        // Arrange
        this.store(
            true,
            Scope.REQUEST,
            Scope.OBJECT,
            "GET",
            "/api/v0/tickets/.*",
            List.of(new StoredEvaluation(VERSION, null, false, null, false))
        );

        // Act + Assert
        assertThat(this.only(true).result()).isEqualTo(Result.FILTERS);
        assertThat(this.all(false)).isEmpty();
    }

    /**
     * Verifies a Statement that let the actor call the API is marked although the object decided the request.
     *
     * Given: a request Statement that allowed, stored as not deciding, and a request with the listed decision.
     * Expect: it decides unless the call itself was refused.
     */
    @ParameterizedTest
    @CsvSource({ "false, OBJECT, true", "true, OBJECT, true", "false, REQUEST, false" })
    @DisplayName("marks the statements that decided the API call")
    void shouldMarkAllowWhenActorMayCallApi(boolean allowed, Scope decidedIn, boolean expected) {
        // Arrange
        this.store(
            allowed,
            decidedIn,
            Scope.REQUEST,
            "GET",
            "/api/v0/tickets/.*",
            List.of(new StoredEvaluation(VERSION, Outcome.ALLOWS, false, null, false))
        );

        // Act + Assert
        assertThat(this.only(true).decides()).isEqualTo(expected);
    }

    private void store(
        boolean allowed,
        Scope decidedIn,
        Scope scope,
        String method,
        String path,
        List<StoredEvaluation> evaluations
    ) {
        AclLogEntryInfo entry = new AclLogEntryInfo(
            REQUEST,
            Instant.EPOCH,
            new UUID(0L, 3L),
            "linh.tran",
            "Linh Tran",
            AccessScope.INSTANCE,
            "GET",
            "/api/v0/tickets/1",
            200,
            allowed,
            decidedIn
        );
        StatementInfo content = new StatementInfo(
            new UUID(0L, 4L),
            "ticket_read",
            null,
            Effect.ALLOW,
            scope,
            new TargetInfo(new ApiInfo(method, path)),
            "true"
        );
        Mockito.when(this.log.find(REQUEST, this.authorization)).thenReturn(
            Optional.of(
                new StoredEntry(
                    entry,
                    List.of(),
                    List.of(),
                    new ObjectReading(ObjectState.NONE, null, Map.of()),
                    new Input("https://app.example/tickets/1", List.of(), null, null, List.of()),
                    List.of(new StoredStatement(VERSION, List.of())),
                    evaluations
                )
            )
        );
        Mockito.when(this.log.versions(any())).thenAnswer(call ->
            call.getArgument(0, Collection.class).isEmpty() ? Map.of() : Map.of(VERSION, content)
        );
        Mockito.when(this.log.versions(any(), any(), anyInt(), anyInt(), any())).thenAnswer(call -> {
            List<UUID> versions = List.copyOf(call.<Map<UUID, Result>>getArgument(0).keySet());
            return new OffsetPage<>(versions, versions.size(), 1);
        });
    }

    private AclLogStatement only(boolean tookPart) {
        assertThat(this.all(tookPart)).hasSize(1);
        return this.all(tookPart).getFirst();
    }

    private List<AclLogStatement> all(boolean tookPart) {
        return new DefaultAclLogService(this.log)
            .statements(
                REQUEST,
                this.authorization,
                tookPart,
                1,
                20,
                new ListQuerySpec<>(QueryPredicates.standard().alwaysTrue())
            )
            .items();
    }
}
