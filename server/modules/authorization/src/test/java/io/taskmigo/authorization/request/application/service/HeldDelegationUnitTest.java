package io.taskmigo.authorization.request.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessChange;
import io.taskmigo.authorization.delegation.AccessDelegationException;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.DelegationRuling;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("feature/access")
class HeldDelegationUnitTest {

    private static final AuthorizationPrincipal CALLER = new AuthorizationPrincipal(UUID.randomUUID(), "manager");
    private static final String PATH = "/api/v0/roles/r1";

    private final StatementInfo given = statement(
        "read_users",
        Effect.ALLOW,
        Scope.REQUEST,
        "GET",
        "/api/v0/users",
        "return true;"
    );

    /// Given: a change that gives nothing, and a caller without any Delegation Statement.
    /// Expect: the change is accepted and nothing was decided.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("asks for no delegation when nothing is given")
    void shouldAcceptWhenChangeGivesNothing() {
        HeldDelegation delegation = held();

        assertThatCode(() ->
            delegation.require(new AccessChange(AccessScope.INSTANCE, state(this.given), AccessState.NOTHING))
        ).doesNotThrowAnyException();
        assertThat(delegation.ruling()).isNull();
    }

    /// Given: callers with an Allow that matches, does not match, or covers another operation, and with a Deny.
    /// Expect: only a matching Allow without a matching Deny accepts the change.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0036")
    @DisplayName("needs a matching allow and no matching deny")
    void shouldRefuseWhenNoAllowMatchesOrDenyMatches() {
        StatementInfo allow = delegation("allow", Effect.ALLOW, "return true;");
        StatementInfo never = delegation("never", Effect.ALLOW, "return false;");
        StatementInfo deny = delegation("deny", Effect.DENY, "return true;");
        StatementInfo idleDeny = delegation("idle_deny", Effect.DENY, "return false;");
        StatementInfo other = statement(
            "other",
            Effect.ALLOW,
            Scope.DELEGATION,
            "*",
            "/api/v0/groups/.*",
            "return true;"
        );
        StatementInfo request = statement("request", Effect.ALLOW, Scope.REQUEST, "*", "/api/v0/.*", "return true;");

        assertThat(this.accepts(held(allow))).isTrue();
        assertThat(this.accepts(held(allow, idleDeny))).isTrue();
        assertThat(this.accepts(held())).isFalse();
        assertThat(this.accepts(held(never))).isFalse();
        assertThat(this.accepts(held(other))).isFalse();
        assertThat(this.accepts(held(request))).isFalse();
        assertThat(this.accepts(held(allow, deny))).isFalse();
    }

    /// Given: a matching Allow beside a Statement whose condition cannot be read, fails, or gives no yes or no.
    /// Expect: the change is refused, whether that Statement allows or denies.
    @Tag("testcase:ACCESS-TC-0106:ZDSY-QeD")
    @ParameterizedTest
    @EnumSource(Effect.class)
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("refuses when a condition cannot be evaluated")
    void shouldRefuseWhenConditionFails(Effect effect) {
        StatementInfo allow = delegation("allow", Effect.ALLOW, "return true;");

        for (String policy : List.of(
            "return change.unknown;",
            "return change.roles;",
            "nonsense(",
            "return \"admin\" in rolesOfUsers([principal.id]);"
        )) {
            HeldDelegation delegation = held(allow, delegation("broken", effect, policy));

            assertThat(this.accepts(delegation)).as(policy).isFalse();
            assertThat(Objects.requireNonNull(delegation.ruling()).verdicts())
                .as(policy)
                .extracting(DelegationRuling.Verdict::error)
                .last()
                .isNotNull();
        }
    }

    /// Given: conditions about each fact of a change that gives one Role with one Statement.
    /// Expect: each condition sees the fact.
    @Tag("testcase:ACCESS-TC-0105:KPihoXZz")
    @ParameterizedTest
    @CsvSource(
        delimiter = '|',
        textBlock = """
        return "support" in change.roles;                       | true
        return "read_users" in change.statements;               | true
        return "other" in change.statements;                    | false
        return change.reachesOtherScopes;                       | false
        return change.expandsDelegation;                        | false
        return confersAccessTo("GET", "/api/v0/users");         | true
        return confersAccessTo("*", "/api/v0/{name}");          | true
        return confersAccessTo("POST", "/api/v0/users");        | false
        return confersAccessTo("*", "/api/v0/acl-logs");        | false
        return request.method == "PATCH";                       | true
        return principal.username == "manager";                 | true
        """
    )
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("lets a condition read each fact of the change")
    void shouldDecideByFactWhenConditionReadsChange(String policy, boolean matches) {
        AccessState after = new AccessState(
            Map.of(UUID.randomUUID(), "support"),
            Map.of(this.given.id(), this.given),
            false
        );
        HeldDelegation delegation = held(delegation("allow", Effect.ALLOW, policy));

        assertThat(accepts(delegation, after)).isEqualTo(matches);
    }

    /// Given: a Deny on the ACL log that is always true, although its text is not just true.
    /// Expect: a broad Allow that comes with it gives no access to the log only when that is certain.
    @ParameterizedTest
    @CsvSource(
        delimiter = '|',
        textBlock = """
        return true;                             | true
        return 1 == 1;                           | true
        return principal.username == "manager";  | false
        """
    )
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("counts a deny only when its condition is certainly true")
    void shouldTreatDenyAsLimitWhenConditionIsConstant(String denyPolicy, boolean accepted) {
        StatementInfo everything = statement("all", Effect.ALLOW, Scope.REQUEST, "*", "/api/v0/.*", "return true;");
        StatementInfo noLog = statement("no_log", Effect.DENY, Scope.REQUEST, "*", "/api/v0/acl-logs", denyPolicy);
        HeldDelegation delegation = held(
            delegation("allow", Effect.ALLOW, "return !confersAccessTo(\"*\", \"/api/v0/acl-logs\");")
        );

        assertThat(accepts(delegation, state(everything, noLog))).isEqualTo(accepted);
    }

    /// Given: a change in another access scope than the one in which the request was decided.
    /// Expect: it is a programming error and never accepted.
    @ParameterizedTest
    @ValueSource(strings = "00000000-0000-0000-0000-0000000000a1")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @DisplayName("refuses to judge a change of another access scope")
    void shouldFailWhenChangeIsInAnotherScope(UUID organizationId) {
        HeldDelegation delegation = held(delegation("allow", Effect.ALLOW, "return true;"));
        AccessChange change = new AccessChange(
            AccessScope.organization(organizationId),
            AccessState.NOTHING,
            state(this.given)
        );

        assertThatThrownBy(() -> delegation.require(change)).isInstanceOf(IllegalArgumentException.class);
    }

    private boolean accepts(HeldDelegation delegation) {
        return accepts(delegation, state(this.given));
    }

    private static boolean accepts(HeldDelegation delegation, AccessState after) {
        boolean accepted;
        try {
            delegation.require(new AccessChange(AccessScope.INSTANCE, AccessState.NOTHING, after));
            accepted = true;
        } catch (AccessDelegationException _) {
            accepted = false;
        }
        assertThat(Objects.requireNonNull(delegation.ruling()).allowed()).isEqualTo(accepted);
        return accepted;
    }

    /// Answers every question about Roles with a failure, as a lost database would.
    private static HeldDelegation held(StatementInfo... statements) {
        return new HeldDelegation(
            CALLER,
            new AuthorizationRequest("PATCH", PATH, Map.of("roleId", "r1")),
            List.of(statements),
            _ -> (_, _) -> {
                throw new IllegalStateException("The Roles cannot be read");
            },
            new StatementArtifactFactory(ObjectAuthorizationTargetResolver.all(List.of()))
        );
    }

    private static AccessState state(StatementInfo... statements) {
        Map<UUID, StatementInfo> byId = new HashMap<>();
        for (StatementInfo statement : statements) {
            byId.put(statement.id(), statement);
        }
        return new AccessState(Map.of(), byId, false);
    }

    private static StatementInfo delegation(String code, Effect effect, String policy) {
        return statement(code, effect, Scope.DELEGATION, "*", "/api/v0/.*", policy);
    }

    private static StatementInfo statement(
        String code,
        Effect effect,
        Scope scope,
        String method,
        String path,
        String policy
    ) {
        return new StatementInfo(
            UUID.randomUUID(),
            code,
            null,
            effect,
            scope,
            new TargetInfo(new ApiInfo(method, path)),
            policy
        );
    }
}
