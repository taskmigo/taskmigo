package io.taskmigo.web.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import com.zaxxer.hikari.HikariDataSource;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.TestPropertySource;

/// Sets passwords through the real API and replaces temporary ones through the real sign-in pages.
@TestPropertySource(properties = "taskmigo.acl-log.recording=true")
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/authentication")
@Tag("feature/people")
class ManagedPasswordIntegrationTest extends ApiIntegrationTestSupport {

    private static final String TEMPORARY = "temporary-passphrase-1";
    private static final String CHOSEN = "chosen-passphrase-22";
    private static final Pattern CSRF = Pattern.compile("name=\"_csrf\"[^>]*content=\"([^\"]+)\"");

    private final UserService users;
    private final JdbcTemplate jdbc;
    private final NimbusJwtEncoder tokens;
    private final HikariDataSource connections;

    ManagedPasswordIntegrationTest(
        UserService users,
        JdbcTemplate jdbc,
        JWKSource<SecurityContext> keys,
        HikariDataSource connections
    ) {
        this.users = users;
        this.jdbc = jdbc;
        this.tokens = new NimbusJwtEncoder(keys);
        this.connections = connections;
    }

    /// Entries are written in order, so once the last request is stored the background writer is idle.
    @AfterEach
    void waitForWriter() throws Exception {
        this.entry(this.request("GET", "/api/v0/groups", this.managerToken(), null));
        await()
            .atMost(Duration.ofSeconds(15))
            .until(() -> this.connections.getHikariPoolMXBean().getActiveConnections() == 0);
    }

    /// Verifies the whole life of a temporary password.
    /// Given: a User without credentials whose manager sets a temporary password.
    /// Expect: sign-in opens only the change form, invalid changes keep the requirement, a valid change makes the
    /// chosen password the only one that works.
    @Tag("testcase:PEOPLE-TC-0020:lOoYbOAC")
    @Test
    @Tag("requirement:USER-FR-0009")
    @Tag("requirement:AUTHENTICATION-FR-0006")
    @Tag("requirement:AUTHENTICATION-AC-0009")
    @DisplayName("requires a temporary password to be replaced before sign-in")
    void shouldRequireChangeWhenPasswordIsTemporary() throws Exception {
        // Arrange
        AuthenticationInfo target = this.createUser();
        HttpResponse<String> set = this.setPassword(target.id(), TEMPORARY, true);
        Browser browser = new Browser(this.port());

        // Act
        String signIn = browser.signIn(target.username(), TEMPORARY);
        String page = browser.get("/change-password").body();
        List<String> refused = List.of(
            browser.change(CHOSEN, CHOSEN + "-typo"),
            browser.change("short", "short"),
            browser.change(TEMPORARY, TEMPORARY)
        );
        boolean stillRequired = this.current(target).passwordChangeRequired();
        String accepted = browser.change(CHOSEN, CHOSEN);

        // Assert
        assertThat(set.statusCode()).isEqualTo(200);
        assertThat(signIn).endsWith("/change-password");
        assertThat(page).contains("data-password-change=\"true\"");
        assertThat(refused).allMatch(location -> location.endsWith("/change-password?error"));
        assertThat(stillRequired).isTrue();
        assertThat(accepted).endsWith("/login?passwordChanged");
        assertThat(browser.signIn(target.username(), TEMPORARY)).endsWith("/login?error");
        assertThat(browser.signIn(target.username(), CHOSEN)).doesNotContain("error", "change-password");
    }

    /// Verifies the change form needs a proof that is still current.
    /// Given: one browser that proved nothing, one that returned to sign-in, and one whose temporary password was
    /// replaced by the manager after it was proven.
    /// Expect: none reaches the form, and the late change is refused without touching the newer password.
    @Tag("testcase:WORKSPACE-TC-0017:28wjVILR")
    @Test
    @Tag("requirement:AUTHENTICATION-FR-0006")
    @Tag("requirement:AUTHENTICATION-AC-0009")
    @DisplayName("refuses a password change without a current proof of the temporary password")
    void shouldRefuseChangeWhenTemporaryPasswordIsNotProven() throws Exception {
        // Arrange
        AuthenticationInfo target = this.createUser();
        this.setPassword(target.id(), TEMPORARY, true);
        Browser stranger = new Browser(this.port());
        Browser cancelled = new Browser(this.port());
        cancelled.signIn(target.username(), TEMPORARY);
        cancelled.get("/login");
        Browser late = new Browser(this.port());
        late.signIn(target.username(), TEMPORARY);
        String csrf = late.csrf("/change-password");

        // Act
        this.setPassword(target.id(), TEMPORARY + "-again", true);
        AuthenticationInfo reset = this.current(target);
        String lateChange = late.post(
            "/change-password",
            Map.of("password", CHOSEN, "confirmation", CHOSEN, "_csrf", csrf)
        );

        // Assert
        assertThat(stranger.get("/change-password").statusCode()).isEqualTo(302);
        assertThat(cancelled.get("/change-password").statusCode()).isEqualTo(302);
        assertThat(late.get("/change-password").statusCode()).isEqualTo(302);
        assertThat(lateChange).endsWith("/login?error");
        assertThat(this.current(target)).isEqualTo(reset);
    }

    /// Verifies a permanent password replaces the earlier one and ends the access it gave.
    /// Given: a User with a password and an access token issued for it.
    /// Expect: the old password and token are refused, and the new password signs in without a mandatory change.
    @Tag("testcase:PEOPLE-TC-0021:FjZdzYX2")
    @Test
    @Tag("requirement:USER-FR-0009")
    @Tag("requirement:USER-AC-0012")
    @DisplayName("ends earlier access when a permanent password is set")
    void shouldEndEarlierAccessWhenPermanentPasswordIsSet() throws Exception {
        // Arrange
        AuthenticationInfo target = this.createUser();
        this.setPassword(target.id(), TEMPORARY, false);
        String token = this.token(this.current(target));
        int before = this.request("GET", "/api/v0/me/settings", token, null).statusCode();

        // Act
        this.setPassword(target.id(), CHOSEN, false);

        // Assert
        assertThat(before).isEqualTo(200);
        assertThat(this.request("GET", "/api/v0/me/settings", token, null).statusCode()).isEqualTo(403);
        Browser browser = new Browser(this.port());
        assertThat(browser.signIn(target.username(), TEMPORARY)).endsWith("/login?error");
        assertThat(browser.signIn(target.username(), CHOSEN)).doesNotContain("error", "change-password");
    }

    /// Verifies refused requests leave the credential unchanged.
    /// Given: an invalid new password, and targets that are not eligible.
    /// Expect: each is refused, the permission check agrees about the targets, and no credential changes.
    @Tag("testcase:PEOPLE-TC-0022:wOvi1vVj")
    @Test
    @Tag("requirement:USER-FR-0009")
    @Tag("requirement:USER-AC-0012")
    @DisplayName("refuses an invalid password and ineligible targets")
    void shouldKeepCredentialWhenRequestIsRefused() throws Exception {
        // Arrange
        AuthenticationInfo target = this.createUser();
        AuthenticationInfo manager = this.users.findForAuthentication("system").orElseThrow();
        UUID unknown = UUID.randomUUID();

        // Act
        int invalid = this.setPassword(target.id(), "short", true).statusCode();
        int self = this.setPassword(manager.id(), CHOSEN, true).statusCode();
        int missing = this.setPassword(unknown, CHOSEN, true).statusCode();

        // Assert
        assertThat(List.of(invalid, self, missing)).containsExactly(400, 404, 404);
        assertThat(this.check(target.id()).statusCode()).isEqualTo(200);
        assertThat(this.check(manager.id()).statusCode()).isEqualTo(404);
        assertThat(this.check(unknown).statusCode()).isEqualTo(404);
        assertThat(this.current(target).passwordHash()).isNull();
        assertThat(this.current(manager)).isEqualTo(manager);
    }

    /// Verifies the evidence of a password change never contains a password.
    /// Given: a permission check followed by a password change, with the ACL log recording.
    /// Expect: the check is recorded as a read and the change as a POST, the audit entry marks the password as
    /// sensitive, and neither table holds a password or a hash.
    @Tag("testcase:PEOPLE-TC-0023:1cloMhSm")
    @Test
    @Tag("requirement:USER-AC-0012")
    @Tag("requirement:AUTHORIZATION-FR-0013")
    @DisplayName("keeps passwords out of the history and the ACL log")
    void shouldMaskPasswordsWhenChangeIsRecorded() throws Exception {
        // Arrange
        AuthenticationInfo target = this.createUser();

        // Act
        Map<String, @Nullable Object> check = this.entry(this.check(target.id()));
        Map<String, @Nullable Object> change = this.entry(this.setPassword(target.id(), TEMPORARY, true));
        String audit = this.jdbc
            .queryForList(
                "select row_to_json(a)::text from audit_logs a where entity_id = ?",
                String.class,
                target.id().toString()
            )
            .toString();

        // Assert
        assertThat(check).containsEntry("method", "GET").containsEntry("allowed", true);
        assertThat(change)
            .containsEntry("method", "POST")
            .containsEntry("allowed", true)
            .containsEntry("object_id", target.id());
        assertThat(change.toString()).contains("[masked:password]");
        String hash = Objects.requireNonNull(this.current(target).passwordHash());
        assertThat(change + audit).doesNotContain(TEMPORARY, hash);
    }

    private AuthenticationInfo createUser() {
        String username = "password-" + UUID.randomUUID().toString().replace("-", "");
        UUID id = this.api()
            .users()
            .create(new CreateUserRequest(username, Set.of(), "Password", "Test", Set.of(), Set.of()));
        return this.users.findForAuthentication(id).orElseThrow();
    }

    private AuthenticationInfo current(AuthenticationInfo user) {
        return this.users.findForAuthentication(user.id()).orElseThrow();
    }

    private HttpResponse<String> check(UUID target) throws Exception {
        return this.request("GET", "/api/v0/users/" + target + "/password", this.managerToken(), null);
    }

    private HttpResponse<String> setPassword(UUID target, String password, boolean temporary) throws Exception {
        String body = "{\"password\":\"%s\",\"changeRequired\":%s}".formatted(password, temporary);
        return this.request("POST", "/api/v0/users/" + target + "/password", this.managerToken(), body);
    }

    private String managerToken() {
        return this.token(this.users.findForAuthentication("system").orElseThrow());
    }

    /// Issues what the token endpoint issues after an interactive sign-in at the current credential revision.
    private String token(AuthenticationInfo user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer("http://localhost:" + this.port())
            .subject(user.username())
            .issuedAt(now)
            .expiresAt(now.plusSeconds(300))
            .claim("principal_type", "user")
            .claim("user_id", user.id().toString())
            .claim("principal_username", user.username())
            .claim(CredentialRevisionClaim.NAME, Long.toString(user.credentialRevision()))
            .build();
        return this.tokens.encode(JwtEncoderParameters.from(claims)).getTokenValue();
    }

    private HttpResponse<String> request(
        String method,
        String path,
        String token,
        @Nullable String json
    ) throws Exception {
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + this.port() + path))
                    .header("Authorization", "Bearer " + token)
                    .header("Content-Type", "application/json")
                    .method(
                        method,
                        json == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json)
                    )
                    .build(),
                HttpResponse.BodyHandlers.ofString()
            );
        }
    }

    private Map<String, @Nullable Object> entry(HttpResponse<String> response) {
        UUID id = UUID.fromString(response.headers().firstValue("X-Request-Id").orElseThrow());
        return await()
            .atMost(Duration.ofSeconds(15))
            .until(
                () -> this.jdbc.queryForList("select * from acl_log_entries where request_id = ?", id),
                rows -> !rows.isEmpty()
            )
            .getFirst();
    }

    private static final class Browser {

        private final HttpClient client = HttpClient.newBuilder()
            .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
        private final String origin;

        private Browser(int port) {
            this.origin = "http://localhost:" + port;
        }

        private HttpResponse<String> get(String path) throws Exception {
            return this.client.send(
                HttpRequest.newBuilder(URI.create(this.origin + path))
                    .GET()
                    .build(),
                HttpResponse.BodyHandlers.ofString()
            );
        }

        /// Submits the sign-in form and returns where it leads.
        private String signIn(String username, String password) throws Exception {
            return this.submit("/login", Map.of("username", username, "password", password));
        }

        /// Submits the change form and returns where it leads.
        private String change(String password, String confirmation) throws Exception {
            return this.submit("/change-password", Map.of("password", password, "confirmation", confirmation));
        }

        private String submit(String path, Map<String, String> fields) throws Exception {
            Map<String, String> form = new HashMap<>(fields);
            form.put("_csrf", this.csrf(path));
            return this.post(path, form);
        }

        private String csrf(String path) throws Exception {
            var csrf = CSRF.matcher(this.get(path).body());
            assertThat(csrf.find()).as("the form contains a CSRF token").isTrue();
            return Objects.requireNonNull(csrf.group(1));
        }

        private String post(String path, Map<String, String> fields) throws Exception {
            String form = fields
                .entrySet()
                .stream()
                .map(field -> field.getKey() + "=" + encode(field.getValue()))
                .collect(Collectors.joining("&"));
            HttpResponse<String> response = this.client.send(
                HttpRequest.newBuilder(URI.create(this.origin + path))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(form))
                    .build(),
                HttpResponse.BodyHandlers.ofString()
            );
            assertThat(response.statusCode()).isEqualTo(302);
            return response.headers().firstValue("location").orElseThrow();
        }

        private static String encode(String value) {
            return URLEncoder.encode(value, StandardCharsets.UTF_8);
        }
    }
}
