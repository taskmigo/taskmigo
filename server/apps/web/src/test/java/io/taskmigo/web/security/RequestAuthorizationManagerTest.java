package io.taskmigo.web.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.RequestAuthorizationResult;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.api.UserService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;

class RequestAuthorizationManagerTest {

    @ParameterizedTest
    @CsvSource({
        "user,alice,ACTIVE,GET,/api/v1/timezones,true",
        "user,alice,ACTIVE,PUT,/api/v1/me/timezone,true",
        "user,alice,ACTIVE,GET,/api/v1/me/timezone,true",
        "user,alice,ACTIVE,POST,/api/v1/timezones/convert,true",
        "user,alice,ACTIVE,DELETE,/api/v1/me/timezone,false",
        "service,alice,ACTIVE,GET,/api/v1/timezones,false",
        "user,system,ACTIVE,GET,/api/v1/timezones,false",
        "user,system,ACTIVE,GET,/api/v1/me/timezone,true",
        "user,system,ACTIVE,PUT,/api/v1/me/timezone,false",
        "user,system,ACTIVE,POST,/api/v1/timezones/convert,true",
        "user,alice,SUSPENDED,GET,/api/v1/timezones,false",
    })
    @DisplayName("allows only eligible human users to access timezone self-service routes")
    void shouldAuthorizeTimeZoneSelfService(
        String principalType,
        String username,
        UserStatus status,
        String method,
        String path,
        boolean granted
    ) {
        UUID userId = UUID.randomUUID();
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getRequestURI()).thenReturn(path);
        when(request.getMethod()).thenReturn(method);
        var context = new RequestAuthorizationContext(request, Map.of());
        var authorization = mock(RequestAuthorization.class);
        var users = mock(UserService.class);
        when(users.require(userId)).thenReturn(
            new UserInfo(userId, username, "Alice", "User", Set.of(), "Alice User", status, null)
        );
        Jwt jwt = Jwt.withTokenValue("token")
            .header("alg", "none")
            .claim("principal_type", principalType)
            .claim("user_id", userId.toString())
            .build();
        var authentication = new JwtAuthenticationToken(jwt, List.of());
        var manager = new RequestAuthorizationManager(authorization, users);

        assertThat(manager.authorize(() -> authentication, context).isGranted()).isEqualTo(granted);
        verifyNoInteractions(authorization);
    }

    /**
     * Verifies that security delegates the available typed principal and request values to Request Authorization.
     *
     * Given: a versioned API request with a matched `userId` path variable and a valid user JWT.
     * Expect: the typed service receives those values and the manager transports only the opaque result context.
     */
    @Test
    @DisplayName("passes typed principal and request values to request authorization")
    void shouldAuthorizeTypedRequestWhenJwtAndRouteVariablesAreValid() {
        // Arrange
        UUID userId = UUID.randomUUID();
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getMethod()).thenReturn("GET");
        when(request.getRequestURI()).thenReturn("/api/v0/users/target/statements");
        RequestAuthorizationContext context = mock(RequestAuthorizationContext.class);
        when(context.getRequest()).thenReturn(request);
        when(context.getVariables()).thenReturn(Map.of("userId", "target"));
        AuthorizationContext authorizationContext = new AuthorizationContext() {};
        RequestAuthorization authorization = mock(RequestAuthorization.class);
        when(authorization.authorize(any(), any())).thenReturn(
            new RequestAuthorizationResult(true, authorizationContext)
        );
        Jwt jwt = Jwt.withTokenValue("token")
            .header("alg", "none")
            .claim("principal_type", "user")
            .claim("user_id", userId.toString())
            .claim("principal_username", "alice")
            .build();
        JwtAuthenticationToken authentication = new JwtAuthenticationToken(jwt, List.of(), "alice");
        UserService users = mock(UserService.class);
        when(users.require(userId)).thenReturn(new UserInfo(userId, "alice", "Alice", "User", Set.of(), "Alice User"));
        RequestAuthorizationManager manager = new RequestAuthorizationManager(authorization, users);

        // Act
        AuthorizationDecision decision = manager.authorize(() -> authentication, context);

        // Assert
        ArgumentCaptor<AuthorizationPrincipal> principal = ArgumentCaptor.forClass(AuthorizationPrincipal.class);
        ArgumentCaptor<AuthorizationRequest> authorizationRequest = ArgumentCaptor.forClass(AuthorizationRequest.class);
        verify(authorization).authorize(principal.capture(), authorizationRequest.capture());
        assertThat(decision.isGranted()).isTrue();
        assertThat(principal.getValue()).isEqualTo(new AuthorizationPrincipal(userId, "alice"));
        assertThat(authorizationRequest.getValue()).isEqualTo(
            new AuthorizationRequest("GET", "/api/v0/users/target/statements", Map.of("userId", "target"))
        );
        verify(request).setAttribute(AuthorizationContext.ATTRIBUTE, authorizationContext);
    }

    /**
     * Verifies that a signed-in User can always manage their own language without a Statement.
     *
     * Given: a valid user JWT requesting the self-service language path and no granting Statement.
     * Expect: the request is granted without consulting Request Authorization.
     */
    @Test
    @Tag("requirement:GENERAL-AC-0003")
    @DisplayName("grants the language self-service path to signed-in users")
    void shouldGrantLanguagePathWhenPrincipalIsUser() {
        // Arrange
        UUID userId = UUID.randomUUID();
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getRequestURI()).thenReturn("/api/v0/me/language");
        RequestAuthorizationContext context = new RequestAuthorizationContext(request, Map.of());
        RequestAuthorization authorization = mock(RequestAuthorization.class);
        Jwt jwt = Jwt.withTokenValue("token")
            .header("alg", "none")
            .claim("principal_type", "user")
            .claim("user_id", userId.toString())
            .build();
        JwtAuthenticationToken authentication = new JwtAuthenticationToken(jwt, List.of());
        UserService users = mock(UserService.class);
        when(users.require(userId)).thenReturn(new UserInfo(userId, "alice", "Alice", "User", Set.of(), "Alice User"));
        RequestAuthorizationManager manager = new RequestAuthorizationManager(authorization, users);

        // Act
        AuthorizationDecision decision = manager.authorize(() -> authentication, context);

        // Assert
        assertThat(decision.isGranted()).isTrue();
        verifyNoInteractions(authorization);
    }

    /**
     * Verifies that a denied typed authorization result remains denied at the web security boundary.
     *
     * Given: a valid JWT and a RequestAuthorization service returning granted = false.
     * Expect: the authorization manager returns a denied decision.
     */
    @Test
    @DisplayName("denies the request when typed request authorization denies")
    void shouldDenyRequestWhenTypedAuthorizationDenies() {
        // Arrange
        UUID userId = UUID.randomUUID();
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getMethod()).thenReturn("GET");
        when(request.getRequestURI()).thenReturn("/api/v0/users");
        RequestAuthorizationContext context = new RequestAuthorizationContext(request, Map.of());
        RequestAuthorization authorization = mock(RequestAuthorization.class);
        when(authorization.authorize(any(), any())).thenReturn(
            new RequestAuthorizationResult(false, new AuthorizationContext() {})
        );
        Jwt jwt = Jwt.withTokenValue("token")
            .header("alg", "none")
            .claim("principal_type", "user")
            .claim("user_id", userId.toString())
            .build();
        JwtAuthenticationToken authentication = new JwtAuthenticationToken(jwt, List.of());
        UserService users = mock(UserService.class);
        when(users.require(userId)).thenReturn(new UserInfo(userId, "alice", "Alice", "User", Set.of(), "Alice User"));
        RequestAuthorizationManager manager = new RequestAuthorizationManager(authorization, users);

        // Act
        AuthorizationDecision decision = manager.authorize(() -> authentication, context);

        // Assert
        assertThat(decision.isGranted()).isFalse();
    }

    /**
     * Verifies that a JWT issued before User deletion cannot continue authorizing requests.
     *
     * Given: a structurally valid pre-existing User JWT whose persisted User is now RETAINED.
     * Expect: the manager denies before evaluating Request Authorization.
     */
    @Test
    @DisplayName("denies pre-existing tokens for retained users")
    void shouldDenyRequestWhenPersistedUserIsRetained() {
        // Arrange
        UUID userId = UUID.randomUUID();
        HttpServletRequest request = mock(HttpServletRequest.class);
        RequestAuthorizationContext context = new RequestAuthorizationContext(request, Map.of());
        RequestAuthorization authorization = mock(RequestAuthorization.class);
        Jwt jwt = Jwt.withTokenValue("token")
            .header("alg", "none")
            .claim("principal_type", "user")
            .claim("user_id", userId.toString())
            .claim("principal_username", "alice")
            .build();
        JwtAuthenticationToken authentication = new JwtAuthenticationToken(jwt, List.of(), "alice");
        UserService users = mock(UserService.class);
        when(users.require(userId)).thenReturn(
            new UserInfo(
                userId,
                "alice",
                "Alice",
                "User",
                Set.of(),
                "Alice User",
                UserStatus.RETAINED,
                Instant.parse("2026-10-03T00:00:00Z")
            )
        );
        RequestAuthorizationManager manager = new RequestAuthorizationManager(authorization, users);

        // Act
        AuthorizationDecision decision = manager.authorize(() -> authentication, context);

        // Assert
        assertThat(decision.isGranted()).isFalse();
        verify(authorization, Mockito.never()).authorize(any(), any());
    }

    /**
     * Verifies that a cached decision avoids a second typed authorization operation for one servlet request.
     *
     * Given: a request whose cached decision attribute is true.
     * Expect: the manager returns granted without invoking RequestAuthorization.
     */
    @Test
    @DisplayName("reuses the typed authorization result for one request")
    void shouldReuseAuthorizationResultWhenSecurityChecksTheRequestAgain() {
        // Arrange
        UUID userId = UUID.randomUUID();
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getMethod()).thenReturn("GET");
        when(request.getRequestURI()).thenReturn("/api/v0/users");
        when(request.getAttribute("taskmigo.authorization.request.decision")).thenReturn(true);
        RequestAuthorizationContext context = new RequestAuthorizationContext(request, Map.of());
        RequestAuthorization authorization = mock(RequestAuthorization.class);
        Jwt jwt = Jwt.withTokenValue("token")
            .header("alg", "none")
            .claim("principal_type", "user")
            .claim("user_id", userId.toString())
            .build();
        JwtAuthenticationToken authentication = new JwtAuthenticationToken(jwt, List.of());
        UserService users = mock(UserService.class);
        when(users.require(userId)).thenReturn(new UserInfo(userId, "alice", "Alice", "User", Set.of(), "Alice User"));
        RequestAuthorizationManager manager = new RequestAuthorizationManager(authorization, users);

        // Act
        AuthorizationDecision decision = manager.authorize(() -> authentication, context);

        // Assert
        assertThat(decision.isGranted()).isTrue();
        verify(authorization, Mockito.never()).authorize(any(), any());
    }
}
