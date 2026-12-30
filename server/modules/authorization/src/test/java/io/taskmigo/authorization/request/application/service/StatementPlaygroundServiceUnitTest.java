package io.taskmigo.authorization.request.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.object.application.service.ObjectAuthorizationSimulator;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.StatementPlayground;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Decision;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Evaluation;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Outcome;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Request;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Resource;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Result;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver.Resolution;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver.SourcedStatement;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryFieldDescriptor;
import io.taskmigo.query.QueryOperator;
import io.taskmigo.query.QueryPath;
import io.taskmigo.query.QuerySchemaView;
import io.taskmigo.query.TypeDescriptor;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

@Tag("requirement:AUTHORIZATION-FR-0010")
@Tag("feature/access")
class StatementPlaygroundServiceUnitTest {

    private static final AuthorizationPrincipal USER = new AuthorizationPrincipal(new UUID(1L, 1L), "linh.tran");
    private static final QuerySchemaView TICKETS = tickets();

    /**
     * Verifies a stored Statement that cannot be compiled denies the request and is named as the reason.
     *
     * Given: a Request Allow that matches, and an Object Statement with an unknown attribute on the same operation.
     * Expect: the action is denied by the broken Statement alone, as in the live authorization.
     */
    @Test
    @DisplayName("names a broken statement as the reason of a denial")
    void shouldNameBrokenStatementWhenItDeniesTheRequest() {
        // Arrange
        StatementInfo allow = statement(1, Effect.ALLOW, Scope.REQUEST, "return true;");
        StatementInfo broken = statement(2, Effect.ALLOW, Scope.OBJECT, "object.removed == \"a\"");

        // Act
        Result result = evaluate(Map.of("status", "OPEN"), allow, broken);

        // Assert
        assertThat(result.current()).isEqualTo(new Decision(false, Scope.REQUEST));
        assertThat(result.statements()).extracting(Evaluation::outcome).containsExactly(Outcome.ALLOWS, Outcome.FAILS);
        assertThat(result.statements()).extracting(Evaluation::decidesCurrent).containsExactly(false, true);
        assertThat(result.statements().get(1).error()).contains("Invalid Statement policy");
    }

    /**
     * Verifies a Deny that compares an absent value wins and says so.
     *
     * Given: Request and Object Allows, and an Object Deny on a Field the Ticket does not have.
     * Expect: the resource is denied by the Deny, which is marked as comparing an absent value.
     */
    @Test
    @DisplayName("marks a deny that compares an absent value")
    void shouldMarkAbsentComparisonWhenDenyReadsAnEmptyField() {
        // Arrange
        StatementInfo request = statement(1, Effect.ALLOW, Scope.REQUEST, "return true;");
        StatementInfo object = statement(2, Effect.ALLOW, Scope.OBJECT, "true");
        StatementInfo deny = statement(3, Effect.DENY, Scope.OBJECT, "object.severity == \"high\"");

        // Act
        Result result = evaluate(Map.of("status", "OPEN"), request, object, deny);

        // Assert
        assertThat(result.current()).isEqualTo(new Decision(false, Scope.OBJECT));
        assertThat(result.statements()).extracting(Evaluation::decidesCurrent).containsExactly(false, false, true);
        assertThat(result.statements()).extracting(Evaluation::comparesAbsent).containsExactly(false, false, true);
        assertThat(result.statements()).extracting(Evaluation::outcome).endsWith(Outcome.DENIES);
    }

    /**
     * Verifies nobody is blamed when the default denies.
     *
     * Given: an action Allow whose Object scope has only an Allow that does not match.
     * Expect: the resource is denied, no Statement decides, and the stage tells where an Allow is missing.
     */
    @Test
    @DisplayName("names no deciding statement when nothing allows the resource")
    void shouldNameNoStatementWhenNothingAllowsTheResource() {
        // Arrange
        StatementInfo request = statement(1, Effect.ALLOW, Scope.REQUEST, "return true;");
        StatementInfo object = statement(2, Effect.ALLOW, Scope.OBJECT, "object.status == \"CLOSED\"");

        // Act
        Result result = evaluate(Map.of("status", "OPEN"), request, object);

        // Assert
        assertThat(result.current()).isEqualTo(new Decision(false, Scope.OBJECT));
        assertThat(result.statements()).extracting(Evaluation::decidesCurrent).containsOnly(false);
        assertThat(result.statements()).extracting(Evaluation::outcome).endsWith(Outcome.DOES_NOT_MATCH);
    }

    /**
     * Verifies Object Statements stay out of a request that has no object.
     *
     * Given: the same Statements, tested without an object.
     * Expect: the decision is about the action only, and only the Request Statement is listed.
     */
    @Test
    @DisplayName("leaves object statements out when the input has no object")
    void shouldEvaluateActionOnlyWhenInputHasNoObject() {
        // Arrange
        StatementInfo request = statement(1, Effect.ALLOW, Scope.REQUEST, "return true;");
        StatementInfo object = statement(2, Effect.DENY, Scope.OBJECT, "true");

        // Act
        Result result = evaluate(null, request, object);

        // Assert
        assertThat(result.current()).isEqualTo(new Decision(true, Scope.REQUEST));
        assertThat(result.statements()).extracting(Evaluation::statementId).containsExactly(request.id());
    }

    private static Result evaluate(@Nullable Map<String, ?> object, StatementInfo... statements) {
        EffectiveStatementSourceResolver effective = (_, _, _, _) ->
            new Resolution(
                Arrays.stream(statements)
                    .map(statement -> new SourcedStatement(statement, List.of()))
                    .toList(),
                List.of(),
                List.of(),
                List.of()
            );
        StatementPlayground playground = new StatementPlaygroundService(
            effective,
            new StatementArtifactFactory(ObjectAuthorizationTargetResolver.all(List.of(TICKETS))),
            new ObjectAuthorizationSimulator(),
            Mockito.mock(StatementService.class),
            Mockito.mock(EffectiveRoleResolver.class)
        );
        Resource resource = object == null ? null : new Resource(TICKETS, QueryFieldContext.empty(), object);
        AuthorizationRequest action = new AuthorizationRequest("GET", "/tickets", Map.of());
        return playground
            .run(null, List.of(new Request(USER, null, action, resource)))
            .results()
            .getFirst();
    }

    private static StatementInfo statement(int number, Effect effect, Scope scope, String policy) {
        return new StatementInfo(
            new UUID(0L, number),
            "statement-" + number,
            null,
            effect,
            scope,
            new TargetInfo(new ApiInfo("GET", "/tickets")),
            policy
        );
    }

    private static QuerySchemaView tickets() {
        List<QueryFieldDescriptor> fields = List.of(field("status", false), field("severity", true));
        return new QuerySchemaView() {
            @Override
            public String operation() {
                return "tickets.list";
            }

            @Override
            public Collection<QueryFieldDescriptor> fields(QueryFieldContext context) {
                return fields;
            }
        };
    }

    private static QueryFieldDescriptor field(String path, boolean nullable) {
        return new QueryFieldDescriptor(
            QueryPath.of(path),
            TypeDescriptor.of(String.class),
            nullable,
            Set.of(QueryOperator.EQ)
        );
    }
}
