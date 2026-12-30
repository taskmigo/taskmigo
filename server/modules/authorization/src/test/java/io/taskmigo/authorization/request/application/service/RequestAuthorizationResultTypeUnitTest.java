package io.taskmigo.authorization.request.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.language.LanguageCompiler;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/access")
class RequestAuthorizationResultTypeUnitTest {

    /**
     * Verifies that request authorization fails closed when a policy does not produce a boolean result.
     *
     * Given: a matching allow Statement whose policy returns the string `allow`.
     * Expect: the authorization decision is denied rather than treating the string as a grant.
     */
    @Tag("testcase:ACCESS-TC-0004:HputQiD6")
    @Test
    @DisplayName("fails closed when a request policy evaluates to a non-boolean value")
    void shouldDenyRequestWhenPolicyResultIsNotBoolean() {
        // Arrange
        EffectiveStatementResolver resolver = mock(EffectiveStatementResolver.class);
        UUID userId = UUID.randomUUID();
        StatementInfo statement = new StatementInfo(
            UUID.randomUUID(),
            "non_boolean_request",
            null,
            Effect.ALLOW,
            Scope.REQUEST,
            new TargetInfo(new ApiInfo("GET", "/api/v0/users")),
            "return \"allow\";"
        );
        when(resolver.resolve(userId, AccessScope.INSTANCE)).thenReturn(List.of(new EffectiveStatement(statement)));
        RequestAuthorizationService service = new RequestAuthorizationService(
            resolver,
            new StatementArtifactFactory(new LanguageCompiler(), ObjectAuthorizationTargetResolver.all(List.of())),
            mock(EffectiveRoleResolver.class)
        );

        // Act
        RequestAuthorizationDecision result = service.authorize(userId, "GET", "/api/v0/users", Map.of());

        // Assert
        assertThat(result.allowed()).isFalse();
    }
}
