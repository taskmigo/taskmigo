package io.taskmigo.web.oauth;

import static org.assertj.core.api.Assertions.assertThat;

import com.zaxxer.hikari.HikariDataSource;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationConsentService;

/// Leaves one database connection free, so an OAuth operation that needs a second one cannot finish. Under load, ten
/// such operations hold the whole pool and wait for each other (#677).
@Tag("feature/authentication")
class OAuthConnectionUsageIntegrationTest extends ApiIntegrationTestSupport {

    private static final Pattern ACCESS_TOKEN = Pattern.compile("\"access_token\":\"([^\"]+)\"");
    /// Shorter than the pool's own timeout, so a waiting operation fails here first.
    private static final Duration LIMIT = Duration.ofSeconds(10);

    private final HttpClient http = HttpClient.newHttpClient();
    private final HikariDataSource pool;
    private final JdbcTemplate jdbc;
    private final OAuth2AuthorizationConsentService consents;

    OAuthConnectionUsageIntegrationTest(
        HikariDataSource pool,
        JdbcTemplate jdbc,
        OAuth2AuthorizationConsentService consents
    ) {
        this.pool = pool;
        this.jdbc = jdbc;
        this.consents = consents;
    }

    /// Verifies that checking a token needs one database connection.
    /// Given: a valid access token and a pool with one free connection.
    /// Expect: HTTP 200 that reports the token as active, within ten seconds.
    @Test
    @DisplayName("introspects a token when one database connection is free")
    void shouldIntrospectTokenWhenOneConnectionIsFree() throws Exception {
        // Arrange
        String token = this.issueToken();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor(); var _ = this.occupyAllButOneConnection()) {
            // Act
            var response = executor.submit(() -> this.post("/oauth2/introspect", "token=" + token));
            // Assert
            assertThat(response)
                .succeedsWithin(LIMIT)
                .satisfies(answer -> {
                    assertThat(answer.statusCode()).isEqualTo(200);
                    assertThat(answer.body()).contains("\"active\":true");
                });
        }
    }

    /// Verifies that revoking a service token, which reads and then replaces its authorization, needs one connection.
    /// Given: a valid access token and a pool with one free connection.
    /// Expect: HTTP 200 within ten seconds, after which the token is no longer active.
    @Test
    @DisplayName("revokes a token when one database connection is free")
    void shouldRevokeTokenWhenOneConnectionIsFree() throws Exception {
        // Arrange
        String token = this.issueToken();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor(); var _ = this.occupyAllButOneConnection()) {
            // Act
            var response = executor.submit(() -> this.post("/oauth2/revoke", "token=" + token));
            // Assert
            assertThat(response)
                .succeedsWithin(LIMIT)
                .satisfies(answer -> assertThat(answer.statusCode()).isEqualTo(200));
        }
        assertThat(this.post("/oauth2/introspect", "token=" + token).body()).contains("\"active\":false");
    }

    /// Verifies that reading a remembered consent needs one database connection.
    /// Given: a persisted consent for the scope openid and a pool with one free connection.
    /// Expect: the consent with that scope, within ten seconds.
    @Test
    @DisplayName("reads a consent when one database connection is free")
    void shouldReadConsentWhenOneConnectionIsFree() throws Exception {
        // Arrange
        this.jdbc.update(
            "insert into oauth2_authorization_consent (registered_client_id, principal_name, authorities) values ('browser', 'consenting-user', 'SCOPE_openid')"
        );
        try (var executor = Executors.newVirtualThreadPerTaskExecutor(); var _ = this.occupyAllButOneConnection()) {
            // Act
            var consent = executor.submit(() ->
                Objects.requireNonNull(this.consents.findById("browser", "consenting-user"))
            );
            // Assert
            assertThat(consent)
                .succeedsWithin(LIMIT)
                .satisfies(found -> assertThat(found.getScopes()).containsExactly("openid"));
        }
    }

    private OccupiedConnections occupyAllButOneConnection() throws SQLException {
        List<Connection> connections = new ArrayList<>();
        while (connections.size() < this.pool.getMaximumPoolSize() - 1) {
            connections.add(this.pool.getConnection());
        }
        return () -> {
            for (Connection connection : connections) {
                connection.close();
            }
        };
    }

    private String issueToken() throws Exception {
        var matcher = ACCESS_TOKEN.matcher(this.post("/oauth2/token", "grant_type=client_credentials").body());
        assertThat(matcher.find()).as("token response contains an access token").isTrue();
        return Objects.requireNonNull(matcher.group(1));
    }

    private HttpResponse<String> post(String path, String form) throws Exception {
        String credentials = Base64.getEncoder().encodeToString(
            "browser:integration-secret".getBytes(StandardCharsets.UTF_8)
        );
        return this.http.send(
            HttpRequest.newBuilder(URI.create("http://localhost:" + this.port() + path))
                .header("Authorization", "Basic " + credentials)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build(),
            HttpResponse.BodyHandlers.ofString()
        );
    }

    @FunctionalInterface
    private interface OccupiedConnections extends AutoCloseable {
        @Override
        void close() throws SQLException;
    }
}
