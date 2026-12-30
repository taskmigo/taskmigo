package io.taskmigo.authorization.request.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.RequestAuthorizationResult;
import io.taskmigo.authorization.request.application.model.AuthorizationSnapshot;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.language.LanguageCompiler;
import io.taskmigo.query.QueryFieldContext;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mockito;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

@ExtendWith(OutputCaptureExtension.class)
@Tag("feature/access")
class RequestAuthorizationServiceUnitTest {

    private final EffectiveStatementResolver statements = mock(EffectiveStatementResolver.class);
    private final EffectiveRoleResolver roles = mock(EffectiveRoleResolver.class);
    private final RequestAuthorizationService service = new RequestAuthorizationService(
        this.statements,
        new StatementArtifactFactory(new LanguageCompiler(), ObjectAuthorizationTargetResolver.all(List.of())),
        this.roles
    );

    /**
     * Verifies the default-deny Request Authorization contract.
     *
     * Given: a principal with no effective Statements for the request.
     * Expect: the request authorization decision is denied.
     */
    @Test
    @DisplayName("denies a request when no statement grants access")
    void shouldDenyRequestWhenNoStatementGrantsAccess() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(List.of());

        // Act
        RequestAuthorizationDecision result = this.service.authorize(
            userId,
            "GET",
            "/api/v0/users",
            Map.of("request", Map.of("method", "GET"))
        );

        // Assert
        assertThat(result.allowed()).isFalse();
    }

    /**
     * Verifies that a matching request allow Statement grants access.
     *
     * Given: an unconditional GET request Statement matching `/api/v0/users`.
     * Expect: the request authorization decision is allowed.
     */
    @Test
    @DisplayName("allows a request when a matching allow statement exists")
    void shouldAllowRequestWhenMatchingAllowStatementExists() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(List.of(effective(Effect.ALLOW)));

        // Act
        RequestAuthorizationDecision result = this.service.authorize(
            userId,
            "GET",
            "/api/v0/users",
            Map.of("request", Map.of("method", "GET"))
        );

        // Assert
        assertThat(result.allowed()).isTrue();
    }

    /**
     * Verifies that a matching deny Statement overrides a matching allow Statement.
     *
     * Given: unconditional allow and deny Statements for the same request.
     * Expect: the request authorization decision is denied.
     */
    @Test
    @DisplayName("denies a request when a matching deny statement exists")
    void shouldDenyRequestWhenMatchingDenyStatementExists() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(
            List.of(effective(Effect.ALLOW), effective(Effect.DENY))
        );

        // Act
        RequestAuthorizationDecision result = this.service.authorize(
            userId,
            "GET",
            "/api/v0/users",
            Map.of("request", Map.of("method", "GET"))
        );

        // Assert
        assertThat(result.allowed()).isFalse();
    }

    /**
     * Verifies that an allow Statement only grants access when its Embedded Language policy returns true.
     *
     * Given: a matching allow Statement whose policy requires the request method to be GET.
     * Expect: GET is allowed and POST is denied by the Language IR evaluator.
     */
    @Test
    @DisplayName("evaluates a request policy before allowing access")
    void shouldEvaluateRequestPolicyWhenMatchingAllowStatementExists() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(
            List.of(effective(Effect.ALLOW, "return request.method == \"GET\";"))
        );

        // Act
        RequestAuthorizationDecision getResult = this.service.authorize(
            userId,
            "GET",
            "/api/v0/users",
            Map.of("request", Map.of("method", "GET"))
        );
        RequestAuthorizationDecision postResult = this.service.authorize(
            userId,
            "POST",
            "/api/v0/users",
            Map.of("request", Map.of("method", "POST"))
        );

        // Assert
        assertThat(getResult.allowed()).isTrue();
        assertThat(postResult.allowed()).isFalse();
    }

    /**
     * Verifies that a matching deny policy overrides an allow policy only when the deny policy returns true.
     *
     * Given: matching allow and deny Statements where the deny policy checks a principal flag.
     * Expect: the flagged principal is denied and the unflagged principal remains allowed.
     */
    @Test
    @DisplayName("applies deny override after evaluating request policies")
    void shouldApplyDenyOverrideWhenDenyPolicyReturnsTrue() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(
            List.of(
                effective(Effect.ALLOW, "return request.method == \"GET\";"),
                effective(Effect.DENY, "return principal.username == \"blocked\";")
            )
        );

        // Act
        RequestAuthorizationDecision blocked = this.service.authorize(
            userId,
            "GET",
            "/api/v0/users",
            Map.of("request", Map.of("method", "GET"), "principal", Map.of("username", "blocked"))
        );
        RequestAuthorizationDecision unblocked = this.service.authorize(
            userId,
            "GET",
            "/api/v0/users",
            Map.of("request", Map.of("method", "GET"), "principal", Map.of("username", "alice"))
        );

        // Assert
        assertThat(blocked.allowed()).isFalse();
        assertThat(unblocked.allowed()).isTrue();
    }

    /**
     * Verifies that a policy evaluation failure cannot turn into an authorization grant.
     *
     * Given: a matching allow Statement containing malformed Embedded Language source.
     * Expect: authorization returns a denied decision.
     */
    @Tag("testcase:ACCESS-TC-0004:HputQiD6")
    @Test
    @DisplayName("fails closed when request policy evaluation fails")
    void shouldDenyRequestWhenPolicyEvaluationFails() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(
            List.of(effective(Effect.ALLOW, "return request.method == ;"))
        );

        // Act
        RequestAuthorizationDecision result = this.service.authorize(
            userId,
            "GET",
            "/api/v0/users",
            Map.of("request", Map.of("method", "GET"))
        );

        // Assert
        assertThat(result.allowed()).isFalse();
    }

    /**
     * Verifies that a stored Statement that cannot be evaluated never grants access and can be found in the log.
     *
     * Given: a valid allow Statement and a second allow Statement with code broken_path and target path "[".
     * Expect: the request is denied and the log names broken_path.
     */
    @Tag("testcase:ACCESS-TC-0005:cZbiQsAs")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0003")
    @DisplayName("[#630] logs which stored statement cannot be evaluated")
    void shouldLogStatementCodeWhenStoredStatementCannotBeEvaluated(CapturedOutput output) {
        // Arrange
        UUID userId = UUID.randomUUID();
        StatementInfo broken = new StatementInfo(
            UUID.randomUUID(),
            "broken_path",
            null,
            Effect.ALLOW,
            Scope.REQUEST,
            new TargetInfo(new ApiInfo("GET", "[")),
            "return true;"
        );
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(
            List.of(effective(Effect.ALLOW), new EffectiveStatement(broken))
        );

        // Act
        RequestAuthorizationResult result = this.service.authorize(
            new AuthorizationPrincipal(userId, "alice"),
            new AuthorizationRequest("GET", "/api/v0/users", Map.of())
        );

        // Assert
        assertThat(result.granted()).isFalse();
        assertThat(output).contains("Statement broken_path");
    }

    /**
     * Verifies that infrastructure failures are not disguised as an ordinary authorization denial.
     *
     * Given: an effective-statement resolver that fails with an unexpected runtime exception.
     * Expect: the exception propagates to the caller instead of being converted to a denied decision.
     */
    @Test
    @DisplayName("propagates unexpected authorization infrastructure failures")
    void shouldPropagateInfrastructureFailureWhenStatementResolutionFailsUnexpectedly() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenThrow(
            new IllegalStateException("database unavailable")
        );

        // Act + Assert
        assertThatThrownBy(() -> this.service.authorize(userId, "GET", "/api/v0/users", Map.of()))
            .isInstanceOf(IllegalStateException.class)
            .hasMessage("database unavailable");
    }

    /**
     * Verifies that Request policies use the supplied path variables without loading business resources.
     *
     * Given: a Request policy comparing a route variable with a constant.
     * Expect: the matching route variable allows the request and no resource-resolution collaborator is required.
     */
    @Test
    @DisplayName("evaluates request path variables without loading resources")
    void shouldEvaluatePathVariablesWhenRequestPolicyUsesAvailableInputs() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(
            List.of(effective(Effect.ALLOW, "return request.pathVariables.userId == \"42\";"))
        );

        // Act
        RequestAuthorizationDecision result = this.service.authorize(
            userId,
            "GET",
            "/api/v0/users",
            Map.of("request", Map.of("pathVariables", Map.of("userId", "42")))
        );

        // Assert
        assertThat(result.allowed()).isTrue();
    }

    /**
     * Verifies that request evaluation uses the effective Statements already captured in an authorization snapshot.
     *
     * Given: an allow snapshot followed by a changed resolver that would no longer grant access.
     * Expect: the request remains allowed and the resolver is not consulted again.
     */
    @Test
    @DisplayName("reuses the authorization snapshot during request evaluation")
    void shouldReuseAuthorizationSnapshotWhenRequestStateChanges() {
        // Arrange
        UUID userId = UUID.randomUUID();
        List<EffectiveStatement> statements = List.of(effective(Effect.ALLOW));
        AuthorizationSnapshot snapshot = new AuthorizationSnapshot(
            userId,
            new StatementArtifactFactory(
                new LanguageCompiler(),
                ObjectAuthorizationTargetResolver.all(List.of())
            ).build(statements, "GET", "/api/v0/users", QueryFieldContext.empty()),
            Map.of("request", Map.of("method", "GET"))
        );

        // Act
        RequestAuthorizationDecision result = this.service.authorize(snapshot, "GET", "/api/v0/users");

        // Assert
        assertThat(result.allowed()).isTrue();
        Mockito.verifyNoInteractions(this.statements);
    }

    /**
     * Verifies that each new authorization operation loads its effective Statements from the resolver.
     *
     * Given: two independent authorization calls for the same user.
     * Expect: the resolver is queried once per call, so committed authorization changes cannot be hidden by a cross-request cache.
     */
    @Tag("testcase:ACCESS-TC-0011:UxWRh1gr")
    @Test
    @DisplayName("loads effective statements for every authorization operation")
    void shouldResolveEffectiveStatementsForEveryAuthorizationOperation() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(List.of(effective(Effect.ALLOW)));

        // Act
        this.service.authorize(userId, "GET", "/api/v0/users", Map.of());
        this.service.authorize(userId, "GET", "/api/v0/users", Map.of());

        // Assert
        verify(this.statements, times(2)).resolve(userId, AccessScope.INSTANCE);
    }

    /**
     * Verifies that the typed public API returns the opaque context for the operation it evaluated.
     *
     * Given: a typed principal/request pair and one matching allow Statement.
     * Expect: the result is granted, carries an Authorization Context, and resolves effective state once.
     */
    @Test
    @DisplayName("returns a reusable opaque context from typed request authorization")
    void shouldReturnReusableContextWhenTypedRequestAuthorizationSucceeds() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(List.of(effective(Effect.ALLOW)));

        // Act
        RequestAuthorizationResult result = this.service.authorize(
            new AuthorizationPrincipal(userId, "alice"),
            new AuthorizationRequest("GET", "/api/v0/users", Map.of())
        );

        // Assert
        assertThat(result.granted()).isTrue();
        assertThat(result.context()).isInstanceOf(AuthorizationContext.class);
        verify(this.statements, times(1)).resolve(userId, AccessScope.INSTANCE);
    }

    /**
     * Verifies that a matching constant-true deny ends authorization before later policy work.
     *
     * Given: a matching allow policy followed by a constant-true deny policy for the same request.
     * Expect: authorization is denied without evaluating the remaining policy.
     */
    @Test
    @DisplayName("short-circuits a request on a constant deny policy")
    void shouldDenyRequestImmediatelyWhenMatchingDenyPolicyIsConstantTrue() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(
            List.of(effective(Effect.ALLOW), effective(Effect.DENY, "return true;"))
        );

        // Act
        RequestAuthorizationDecision result = this.service.authorize(
            userId,
            "GET",
            "/api/v0/users",
            Map.of("request", Map.of("path", Map.of("userId", "target-user")))
        );

        // Assert
        assertThat(result.allowed()).isFalse();
    }

    /// Given: a User with an API Allow who also has UI Statements: a Deny of everything and one whose condition fails.
    /// Expect: the request is decided as without them, and the record of the decision names none of them.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0040")
    @DisplayName("decides a request without UI statements")
    void aUiStatementDoesNotChangeAnApiDecision() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(
            List.of(effective(Effect.ALLOW), ui(Effect.DENY, "*", "return true;"), ui(Effect.ALLOW, "*", "broken("))
        );

        // Act
        RequestAuthorizationResult result = this.service.authorize(
            new AuthorizationPrincipal(userId, "someone"),
            new AuthorizationRequest("GET", "/api/v0/users", Map.of())
        );

        // Assert
        assertThat(result.granted()).isTrue();
        assertThat(Objects.requireNonNull(result.context().evidence()).statements()).allSatisfy(statement ->
            assertThat(statement.scope()).isEqualTo(Scope.REQUEST)
        );
    }

    /// Given: a User who only has a UI Allow of everything.
    /// Expect: a request is refused, because a UI Allow gives no permission.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0040")
    @DisplayName("grants no request by a UI allow")
    void aUiAllowGrantsNoRequest() {
        // Arrange
        UUID userId = UUID.randomUUID();
        when(this.statements.resolve(userId, AccessScope.INSTANCE)).thenReturn(
            List.of(ui(Effect.ALLOW, "*", "return true;"))
        );

        // Act
        RequestAuthorizationResult result = this.service.authorize(
            new AuthorizationPrincipal(userId, "someone"),
            new AuthorizationRequest("GET", "/api/v0/users", Map.of())
        );

        // Assert
        assertThat(result.granted()).isFalse();
    }

    private static EffectiveStatement ui(Effect effect, String resource, String policy) {
        return new EffectiveStatement(
            new StatementInfo(
                UUID.randomUUID(),
                "statement-" + UUID.randomUUID(),
                null,
                effect,
                Scope.UI,
                TargetInfo.ofUi(resource),
                policy
            )
        );
    }

    private static EffectiveStatement effective(Effect effect) {
        return effective(effect, "return true;");
    }

    private static EffectiveStatement effective(Effect effect, String policy) {
        return new EffectiveStatement(statement(effect, policy));
    }

    private static StatementInfo statement(Effect effect, String policy) {
        return new StatementInfo(
            UUID.randomUUID(),
            "statement-" + UUID.randomUUID(),
            null,
            effect,
            Scope.REQUEST,
            new TargetInfo(new ApiInfo("GET", "/api/v0/users")),
            policy
        );
    }
}
