package io.taskmigo.web.oauth;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.PostgresTestConfiguration;
import io.taskmigo.identity.user.SystemUser;
import io.taskmigo.identity.user.application.api.UserService;
import java.util.Objects;
import java.util.UUID;
import java.util.regex.Pattern;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestConstructor;
import org.springframework.web.client.RestClient;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
        "taskmigo.oauth.signing-key-file=build/test-data/browser-auth-signing-key.pem",
        "taskmigo.oauth.signing-key-auto-create=true",
    }
)
@Import(PostgresTestConfiguration.class)
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
class InteractiveAuthenticationIntegrationTest {

    private final UserDetailsService userDetails;
    private final PasswordEncoder passwordEncoder;
    private final UserService users;
    private final JdbcTemplate jdbc;

    @LocalServerPort
    private int port;

    InteractiveAuthenticationIntegrationTest(
        UserDetailsService userDetails,
        PasswordEncoder passwordEncoder,
        UserService users,
        JdbcTemplate jdbc
    ) {
        this.userDetails = userDetails;
        this.passwordEncoder = passwordEncoder;
        this.users = users;
        this.jdbc = jdbc;
    }

    /**
     * Verifies that persisted system-user credentials are exposed through the composed interactive-authentication
     * services without changing Identity-owned user state.
     *
     * Given: the provisioned System User and its persisted password hash.
     * Expect: the composed UserDetailsService exposes the same enabled principal and the configured encoder validates
     * the integration password against both persisted and security-facing credentials.
     */
    @Test
    @DisplayName("authenticates the persisted system user through the web security configuration")
    void shouldAuthenticateSystemUserWhenPersistedCredentialsAreValid() {
        // Arrange
        var persisted = this.users.findForAuthentication(SystemUser.USERNAME).orElseThrow();
        var info = this.users.require(persisted.id());
        String persistedHash = Objects.requireNonNull(persisted.passwordHash());

        // Act
        var principal = this.userDetails.loadUserByUsername(SystemUser.USERNAME);

        // Assert
        assertThat(info.username()).isEqualTo(SystemUser.USERNAME);
        assertThat(info.firstName()).isEqualTo(SystemUser.FIRST_NAME);
        assertThat(info.lastName()).isEqualTo(SystemUser.LAST_NAME);
        assertThat(info.emails()).isEmpty();
        assertThat(principal.getUsername()).isEqualTo(SystemUser.USERNAME);
        assertThat(principal.isEnabled()).isTrue();
        assertThat(principal.getAuthorities()).extracting(Object::toString).containsExactly("ROLE_SYSTEM");
        assertThat(this.passwordEncoder.matches("integration-password", persistedHash)).isTrue();
        assertThat(this.passwordEncoder.matches("integration-password", principal.getPassword())).isTrue();
    }

    /**
     * Verifies that a retained User cannot authenticate even while its credential is temporarily retained.
     *
     * Given: a RETAINED User with a valid persisted password hash.
     * Expect: the security-facing principal is disabled and Identity reports the account inactive.
     */
    @Test
    @DisplayName("disables retained users for interactive authentication")
    void shouldDisableRetainedUserForInteractiveAuthentication() {
        // Arrange
        UUID userId = UUID.randomUUID();
        String username = "retained-auth-" + userId;
        String passwordHash = this.passwordEncoder.encode("retained-password");
        this.jdbc.update(
            """
            insert into users (id, username, first_name, last_name, status, retained_at, password_hash)
            values (?, ?, 'Retained', 'User', 'RETAINED', current_timestamp, ?)
            """,
            userId,
            username,
            passwordHash
        );

        try {
            // Act
            var principal = this.userDetails.loadUserByUsername(username);
            var persisted = this.users.findForAuthentication(username).orElseThrow();

            // Assert
            assertThat(principal.isEnabled()).isFalse();
            assertThat(persisted.active()).isFalse();
            assertThat(this.passwordEncoder.matches("retained-password", principal.getPassword())).isTrue();
        } finally {
            this.jdbc.update("delete from users where id = ?", userId);
        }
    }

    /**
     * Verifies that OAuth/OpenID Connect endpoint wiring remains active after moving framework composition.
     *
     * Given: the web application running on a random port with a development signing key.
     * Expect: the provider-discovery document advertises authorization, token, JWK, and logout endpoints.
     */
    @Test
    @DisplayName("exposes the OpenID Connect provider configuration")
    void shouldExposeOidcProviderConfigurationWhenDiscoveryEndpointIsRequested() {
        // Arrange
        RestClient client = RestClient.builder()
            .baseUrl("http://localhost:" + this.port)
            .build();

        // Act
        String response = Objects.requireNonNull(
            client.get().uri("/.well-known/openid-configuration").retrieve().body(String.class)
        );

        // Assert
        assertThat(response)
            .contains("authorization_endpoint")
            .contains("token_endpoint")
            .contains("jwks_uri")
            .contains("end_session_endpoint");
    }

    /**
     * Verifies that the actual authorization-server login response contains its React mount point, content-hashed assets and real CSRF token.
     *
     * Given: an unauthenticated GET /login against the composed Spring application.
     * Expect: HTTP 200 HTML, no-store caching and a populated CSRF context.
     */
    @Test
    @DisplayName("renders the branded credential screen with CSRF protection")
    void shouldRenderCredentialFormWhenLoginPageIsRequested() {
        // Arrange
        RestClient client = RestClient.builder()
            .baseUrl("http://localhost:" + this.port)
            .build();

        // Act
        var response = client.get().uri("/login").retrieve().toEntity(String.class);

        // Assert
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getHeaders().getFirst("Content-Type")).startsWith("text/html");
        assertThat(response.getHeaders().getCacheControl()).contains("no-store");
        assertThat(response.getBody())
            .contains("id=\"login-root\"", "data-login-failed=\"false\"", "Enable JavaScript to sign in.")
            .containsPattern("name=\"_csrf\"[^>]*content=\"[^\"]+\"")
            .containsPattern("src=\"/login/assets/[^\"]+\\.js\"")
            .containsPattern("href=\"/login/assets/[^\"]+\\.css\"")
            .doesNotContain("th:content", "th:attr", "th:src", "preview-only", "name=\"password\"");
    }

    /**
     * Verifies that the shared compiled stylesheet is available without authentication.
     *
     * Given: a browser requesting the stylesheet referenced by the login template.
     * Expect: CSS served from the generated classpath resource, including the shared primary and focus styles.
     */
    @Test
    @DisplayName("serves the shared login stylesheet")
    void shouldServeSharedLoginStylesheet() {
        // Arrange
        RestClient client = RestClient.builder()
            .baseUrl("http://localhost:" + this.port)
            .build();

        // Act
        var response = client.get().uri(loginAsset(client, "css")).retrieve().toEntity(String.class);

        // Assert
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getHeaders().getFirst("Content-Type")).startsWith("text/css");
        assertThat(response.getBody()).contains("--primary:", "--ring:", ".bg-primary", ".border-input");
    }

    /**
     * Verifies that Spring serves the compiled React application without authentication.
     *
     * Given: a browser requesting the login bundle referenced by the HTML shell.
     * Expect: a JavaScript resource containing the credential screen and generic error message.
     */
    @Test
    @DisplayName("serves the compiled authorization application")
    void shouldServeAuthorizationApplication() {
        // Arrange
        RestClient client = RestClient.builder()
            .baseUrl("http://localhost:" + this.port)
            .build();

        // Act
        var response = client.get().uri(loginAsset(client, "js")).retrieve().toEntity(String.class);

        // Assert
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getHeaders().getFirst("Content-Type")).contains("javascript");
        assertThat(response.getBody()).contains(
            "Unable to sign in. Check your username and password and try again.",
            "login-root"
        );
    }

    private static String loginAsset(RestClient client, String extension) {
        String html = Objects.requireNonNull(client.get().uri("/login").retrieve().body(String.class));
        var matcher = Pattern.compile("(/login/assets/[^\"]+\\." + extension + ")\"").matcher(html);
        assertThat(matcher.find())
            .as("login page references a " + extension + " asset")
            .isTrue();
        return Objects.requireNonNull(matcher.group(1));
    }

    /**
     * Verifies that the authorization server never reflects failure details into its login error page.
     *
     * Given: GET /login?error=internal-error-details.
     * Expect: only a boolean failure flag is exposed to React, without reflecting the supplied error detail.
     */
    @Test
    @DisplayName("renders only generic login failure feedback")
    void shouldRenderGenericErrorWhenLoginFailureIsRequested() {
        // Arrange
        RestClient client = RestClient.builder()
            .baseUrl("http://localhost:" + this.port)
            .build();

        // Act
        String html = Objects.requireNonNull(
            client.get().uri("/login?error=internal-error-details").retrieve().body(String.class)
        );

        // Assert
        assertThat(html).contains("data-login-failed=\"true\"").doesNotContain("internal-error-details");
    }

    /**
     * Verifies that valid credentials alone cannot bypass the Spring Security CSRF filter.
     *
     * Given: a direct POST /login with the provisioned system user's correct integration password but no CSRF token.
     * Expect: HTTP 403 rather than authentication success or a redirect.
     */
    @Test
    @DisplayName("rejects credential submissions without a CSRF token")
    void shouldRejectLoginWhenCsrfTokenIsMissing() {
        // Arrange
        RestClient client = RestClient.builder()
            .baseUrl("http://localhost:" + this.port)
            .build();

        // Act
        int status = client
            .post()
            .uri("/login")
            .contentType(MediaType.APPLICATION_FORM_URLENCODED)
            .body("username=" + SystemUser.USERNAME + "&password=integration-password")
            .exchange((request, response) -> response.getStatusCode().value());

        // Assert
        assertThat(status).isEqualTo(403);
    }
}
