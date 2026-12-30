package io.taskmigo.web.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.RequestAuthorizationResult;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.security.accessscope.AccessScopeSelection;
import io.taskmigo.web.security.objectauthorization.ApiRouteCatalog;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;

@Tag("feature/access")
class RequestAuthorizationManagerUnitTest {

    private final ApiRouteCatalog routes = mock(ApiRouteCatalog.class);
    private final AccessScopeSelection scopes = mock(AccessScopeSelection.class);

    @BeforeEach
    void selectInstance() {
        when(this.scopes.select(any(), any(), any())).thenReturn(Optional.of(AccessScope.INSTANCE));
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
        when(this.routes.variables("GET", "/api/v0/users/target/statements")).thenReturn(Map.of("userId", "target"));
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
        when(users.findForAuthentication(userId)).thenReturn(
            Optional.of(new AuthenticationInfo(userId, "alice", "Alice User", true, "{bcrypt}hash"))
        );
        RequestAuthorizationManager manager = new RequestAuthorizationManager(
            authorization,
            users,
            this.routes,
            this.scopes
        );

        // Act
        AuthorizationDecision decision = manager.authorize(() -> authentication, context);

        // Assert
        ArgumentCaptor<AuthorizationPrincipal> principal = ArgumentCaptor.forClass(AuthorizationPrincipal.class);
        ArgumentCaptor<AuthorizationRequest> authorizationRequest = ArgumentCaptor.forClass(AuthorizationRequest.class);
        verify(authorization).authorize(principal.capture(), authorizationRequest.capture());
        assertThat(decision.isGranted()).isTrue();
        assertThat(principal.getValue()).isEqualTo(new AuthorizationPrincipal(userId, "alice"));
        assertThat(authorizationRequest.getValue())
            .usingRecursiveComparison()
            .ignoringFields("body")
            .isEqualTo(new AuthorizationRequest("GET", "/api/v0/users/target/statements", Map.of("userId", "target")));
        verify(request).setAttribute(AuthorizationContext.ATTRIBUTE, authorizationContext);
    }

    /**
     * Verifies that a signed-in User can always manage their own settings without a Statement.
     *
     * Given: a valid user JWT requesting a self-service settings path and no granting Statement.
     * Expect: the request is granted without consulting Request Authorization.
     */
    @ParameterizedTest
    @ValueSource(strings = { "/api/v0/me/settings", "/api/v0/me/settings/time-zones" })
    @Tag("requirement:GENERAL-AC-0003")
    @Tag("requirement:GENERAL-FR-0004")
    @DisplayName("grants the settings self-service path to signed-in users")
    void shouldGrantSettingsPathWhenPrincipalIsUser(String path) {
        // Arrange
        UUID userId = UUID.randomUUID();
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getMethod()).thenReturn("GET");
        when(request.getRequestURI()).thenReturn(path);
        RequestAuthorizationContext context = new RequestAuthorizationContext(request, Map.of());
        RequestAuthorization authorization = mock(RequestAuthorization.class);
        Jwt jwt = Jwt.withTokenValue("token")
            .header("alg", "none")
            .claim("principal_type", "user")
            .claim("user_id", userId.toString())
            .build();
        JwtAuthenticationToken authentication = new JwtAuthenticationToken(jwt, List.of());
        UserService users = mock(UserService.class);
        when(users.findForAuthentication(userId)).thenReturn(
            Optional.of(new AuthenticationInfo(userId, "alice", "Alice User", true, "{bcrypt}hash"))
        );
        RequestAuthorizationManager manager = new RequestAuthorizationManager(
            authorization,
            users,
            this.routes,
            this.scopes
        );

        // Act
        AuthorizationDecision decision = manager.authorize(() -> authentication, context);

        // Assert
        assertThat(decision.isGranted()).isTrue();
        verifyNoInteractions(authorization);
    }

    /// Verifies that a request for headers only is decided as the reading that it stands for.
    ///
    /// Given: a valid user JWT and a HEAD request.
    /// Expect: Request Authorization receives the method GET, so targets and conditions see the same request.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0012")
    @DisplayName("[#688] authorizes a request for headers as a request for the content")
    void shouldAuthorizeAsGetWhenRequestAsksForHeaders() {
        // Arrange
        UUID userId = UUID.randomUUID();
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getMethod()).thenReturn("HEAD");
        when(request.getRequestURI()).thenReturn("/api/v0/users");
        RequestAuthorization authorization = mock(RequestAuthorization.class);
        when(authorization.authorize(any(), any())).thenReturn(
            new RequestAuthorizationResult(true, new AuthorizationContext() {})
        );
        Jwt jwt = Jwt.withTokenValue("token")
            .header("alg", "none")
            .claim("principal_type", "user")
            .claim("user_id", userId.toString())
            .build();
        UserService users = mock(UserService.class);
        when(users.findForAuthentication(userId)).thenReturn(
            Optional.of(new AuthenticationInfo(userId, "alice", "Alice User", true, "{bcrypt}hash"))
        );
        RequestAuthorizationManager manager = new RequestAuthorizationManager(
            authorization,
            users,
            this.routes,
            this.scopes
        );

        // Act
        manager.authorize(
            () -> new JwtAuthenticationToken(jwt, List.of(), "alice"),
            new RequestAuthorizationContext(request, Map.of())
        );

        // Assert
        ArgumentCaptor<AuthorizationRequest> authorizationRequest = ArgumentCaptor.forClass(AuthorizationRequest.class);
        verify(authorization).authorize(
            eq(new AuthorizationPrincipal(userId, "alice")),
            authorizationRequest.capture()
        );
        assertThat(authorizationRequest.getValue())
            .usingRecursiveComparison()
            .ignoringFields("body")
            .isEqualTo(new AuthorizationRequest("GET", "/api/v0/users", Map.of()));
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
        when(users.findForAuthentication(userId)).thenReturn(
            Optional.of(new AuthenticationInfo(userId, "alice", "Alice User", true, "{bcrypt}hash"))
        );
        RequestAuthorizationManager manager = new RequestAuthorizationManager(
            authorization,
            users,
            this.routes,
            this.scopes
        );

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
        when(users.findForAuthentication(userId)).thenReturn(
            Optional.of(new AuthenticationInfo(userId, "alice", "Alice User", false, "{bcrypt}hash"))
        );
        RequestAuthorizationManager manager = new RequestAuthorizationManager(
            authorization,
            users,
            this.routes,
            this.scopes
        );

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
        when(users.findForAuthentication(userId)).thenReturn(
            Optional.of(new AuthenticationInfo(userId, "alice", "Alice User", true, "{bcrypt}hash"))
        );
        RequestAuthorizationManager manager = new RequestAuthorizationManager(
            authorization,
            users,
            this.routes,
            this.scopes
        );

        // Act
        AuthorizationDecision decision = manager.authorize(() -> authentication, context);

        // Assert
        assertThat(decision.isGranted()).isTrue();
        verify(authorization, Mockito.never()).authorize(any(), any());
    }

    /// Verifies credential fencing precedes even automatically allowed account-settings access.
    /// Given: a revision-zero JWT and a persisted credential replaced at revision one.
    /// Expect: no normal API access or ACL evaluation.
    @Test
    @DisplayName("denies a stale credential revision before self-service authorization")
    void shouldDenySettingsWhenCredentialRevisionIsStale() {
        // Arrange
        UUID userId = UUID.randomUUID();
        HttpServletRequest request = mock(HttpServletRequest.class);
        var context = new RequestAuthorizationContext(request, Map.of());
        RequestAuthorization authorization = mock(RequestAuthorization.class);
        Jwt jwt = Jwt.withTokenValue("token")
            .header("alg", "none")
            .claim("principal_type", "user")
            .claim("user_id", userId.toString())
            .claim("credential_revision", "0")
            .build();
        var authentication = new JwtAuthenticationToken(jwt, List.of());
        UserService users = mock(UserService.class);
        when(users.findForAuthentication(userId)).thenReturn(
            Optional.of(new AuthenticationInfo(userId, "alice", "Alice User", true, "{bcrypt}hash", false, 1))
        );
        var manager = new RequestAuthorizationManager(authorization, users, this.routes, this.scopes);

        // Act
        var decision = manager.authorize(() -> authentication, context);

        // Assert
        assertThat(decision.isGranted()).isFalse();
        verifyNoInteractions(authorization);
    }
}
