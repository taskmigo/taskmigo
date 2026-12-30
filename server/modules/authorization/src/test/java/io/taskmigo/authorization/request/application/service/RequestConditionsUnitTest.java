package io.taskmigo.authorization.request.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.AccessScopeFields;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.RequestAuthorizationResult;
import io.taskmigo.authorization.request.RequestBodyReader;
import io.taskmigo.authorization.request.UnreadableBodyException;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.language.LanguageCompiler;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("requirement:AUTHORIZATION-FR-0017")
@Tag("feature/access")
class RequestConditionsUnitTest {

    private static final UUID USER = UUID.randomUUID();
    private static final UUID ROLE = UUID.randomUUID();
    private static final UUID GROUP = UUID.randomUUID();
    private static final String GIVES = """
    return "secret" in rolesOfRoles(request.body.roleIds) || "secret" in rolesOfGroups(request.body.groupIds);
    """;

    private final EffectiveStatementResolver statements = mock(EffectiveStatementResolver.class);
    private final EffectiveRoleResolver roles = mock(EffectiveRoleResolver.class);
    private final RequestAuthorizationService service = new RequestAuthorizationService(
        this.statements,
        new StatementArtifactFactory(
            new LanguageCompiler(),
            ObjectAuthorizationTargetResolver.all(List.of()),
            (method, pathMatcher) -> Set.of("roleIds", "groupIds"),
            AccessScopeFields.NONE
        ),
        this.roles
    );

    /// Verifies that a condition can judge what a request gives by the ids in its body.
    /// Given: a Deny for a Role that comes with a Role or a Group of the body.
    /// Expect: a body that brings it is refused, and one that brings something else or nothing is allowed.
    @Test
    @DisplayName("judges a request by the roles that its body brings")
    void shouldRefuseRequestWhenBodyBringsRole() {
        when(this.roles.ofRoles(AccessScope.INSTANCE, AccessScope.INSTANCE, List.of(ROLE))).thenReturn(
            List.of("other", "secret")
        );
        when(this.roles.ofGroups(AccessScope.INSTANCE, AccessScope.INSTANCE, List.of(GROUP))).thenReturn(
            List.of("other")
        );

        assertThat(this.authorize(Map.of("roleIds", List.of(ROLE.toString()))::get).granted()).isFalse();
        assertThat(this.authorize(Map.of("groupIds", List.of(GROUP.toString()))::get).granted()).isTrue();
        assertThat(this.authorize(Map.of("roleIds", List.<String>of())::get).granted()).isTrue();
        assertThat(this.authorize(RequestBodyReader.EMPTY).granted()).isTrue();
    }

    /// Verifies that a condition which cannot be answered never lets a request through.
    /// Given: a body that cannot be read, an id that is none, and a lookup that fails.
    /// Expect: each request is refused although an Allow matches.
    @Tag("testcase:ACCESS-TC-0035:70pOkNra")
    @Test
    @DisplayName("refuses a request when the body or the roles cannot be read")
    void shouldRefuseRequestWhenConditionCannotBeAnswered() {
        when(this.roles.ofRoles(any(), any(), any())).thenThrow(new IllegalStateException("no connection"));

        RequestBodyReader unreadable = _ -> {
            throw new UnreadableBodyException();
        };
        assertThat(this.authorize(unreadable).granted()).isFalse();
        assertThat(this.authorize(Map.of("roleIds", List.of("no-id"))::get).granted()).isFalse();
        assertThat(this.authorize(Map.of("roleIds", List.of(ROLE.toString()))::get).granted()).isFalse();
    }

    /// Verifies that the decision can be explained after the request, from the values it was made with.
    /// Given: a decided request whose body is gone and whose Role has lost the secret Role since.
    /// Expect: the evidence still has the list and the Roles of the decision, found only once.
    @Tag("testcase:ACCESS-TC-0072:VJEyAXJN")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @DisplayName("keeps what the decision was based on")
    void shouldKeepValuesWhenRequestHasEnded() {
        when(this.roles.ofRoles(AccessScope.INSTANCE, AccessScope.INSTANCE, List.of(ROLE)))
            .thenReturn(List.of("secret"))
            .thenReturn(List.of());
        RequestBodyReader once = mock(RequestBodyReader.class);
        when(once.list("roleIds"))
            .thenReturn(List.of(ROLE.toString()))
            .thenThrow(new IllegalStateException("The request has ended"));

        RequestAuthorizationResult result = this.authorize(once);

        AuthorizationEvidence evidence = Objects.requireNonNull(result.context().evidence());
        List<String> ids = Objects.requireNonNull(evidence.request().body().list("roleIds"));
        assertThat(ids).containsExactly(ROLE.toString());
        List<@Nullable Object> arguments = new ArrayList<>();
        arguments.add(ids);
        assertThat(evidence.functions().of(AccessScope.INSTANCE).call("rolesOfRoles", arguments)).isEqualTo(
            List.of("secret")
        );
        verify(this.roles, times(1)).ofRoles(any(), any(), any());
    }

    /// Verifies that a condition reads the same list when it gives the body a name first.
    /// Given: a Deny that reads the Roles through a constant for the body.
    /// Expect: a body that brings the Role is refused, and one that brings another Role is allowed.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @DisplayName("reads the body through a constant")
    void shouldReadListWhenConditionNamesBodyFirst() {
        UUID other = UUID.randomUUID();
        when(this.roles.ofRoles(AccessScope.INSTANCE, AccessScope.INSTANCE, List.of(ROLE))).thenReturn(
            List.of("secret")
        );
        when(this.roles.ofRoles(AccessScope.INSTANCE, AccessScope.INSTANCE, List.of(other))).thenReturn(
            List.of("other")
        );
        String policy = "const body = request.body; return \"secret\" in rolesOfRoles(body.roleIds);";

        assertThat(this.authorize(Map.of("roleIds", List.of(ROLE.toString()))::get, policy).granted()).isFalse();
        assertThat(this.authorize(Map.of("roleIds", List.of(other.toString()))::get, policy).granted()).isTrue();
    }

    private RequestAuthorizationResult authorize(RequestBodyReader body) {
        return this.authorize(body, GIVES);
    }

    private RequestAuthorizationResult authorize(RequestBodyReader body, String deny) {
        when(this.statements.resolve(USER, AccessScope.INSTANCE)).thenReturn(
            List.of(statement(Effect.ALLOW, "return true;"), statement(Effect.DENY, deny))
        );
        return this.service.authorize(
            new AuthorizationPrincipal(USER, "alice"),
            new AuthorizationRequest("POST", "/api/v0/users", Map.of(), body)
        );
    }

    private static EffectiveStatement statement(Effect effect, String policy) {
        return new EffectiveStatement(
            new StatementInfo(
                UUID.randomUUID(),
                "statement",
                null,
                effect,
                Scope.REQUEST,
                new TargetInfo(new ApiInfo("POST", "/api/v0/users")),
                policy
            )
        );
    }
}
