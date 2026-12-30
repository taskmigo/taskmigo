package io.taskmigo.web.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Chooses a time zone through the real API as Users who hold no Role, Group or Statement.
@Tag("feature/audit")
@Tag("feature/general")
@Tag("feature/tickets")
class UserTimeZoneIntegrationTest extends ApiIntegrationTestSupport {

    private static final String SETTINGS = "/api/v0/me/settings";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final UserService users;
    private final JdbcTemplate jdbc;
    private final NimbusJwtEncoder tokens;

    UserTimeZoneIntegrationTest(UserService users, JdbcTemplate jdbc, JWKSource<SecurityContext> keys) {
        this.users = users;
        this.jdbc = jdbc;
        this.tokens = new NimbusJwtEncoder(keys);
    }

    /// Verifies the life of one User's time zone, and that it stays their own.
    /// Given: two Users who chose nothing.
    /// Expect: UTC applies to both; one User's choice is stored under its current name with its rules, an unsupported
    /// one changes nothing, the other User still has UTC, and no audit event is recorded.
    @Tag("testcase:GENERAL-TC-0033:FKpTglvZ")
    @Tag("testcase:GENERAL-TC-0034:1oZxWTR7")
    @Test
    @Tag("requirement:GENERAL-FR-0004")
    @Tag("requirement:GENERAL-AC-0008")
    @DisplayName("keeps each user's own time zone")
    void shouldKeepOwnTimeZoneWhenUserChoosesOne() throws Exception {
        // Arrange
        String user = this.token(this.createUser());
        String other = this.token(this.createUser());
        long audited = this.auditEvents();

        // Act
        JsonNode initial = data(this.request("GET", SETTINGS, user, null));
        JsonNode chosen = data(this.request("PATCH", SETTINGS, user, "{\"timeZone\":\"Asia/Saigon\"}"));
        HttpResponse<String> refused = this.request("PATCH", SETTINGS, user, "{\"timeZone\":\"Etc/GMT+7\"}");
        JsonNode kept = data(this.request("GET", SETTINGS, user, null));
        JsonNode others = data(this.request("GET", SETTINGS, other, null));

        // Assert
        assertThat(initial.path("timeZone").isNull()).isTrue();
        assertThat(initial.path("timeZoneRules").path("name").asString()).isEqualTo("UTC");
        assertThat(chosen.path("timeZone").asString()).isEqualTo("Asia/Ho_Chi_Minh");
        assertThat(refused.statusCode()).isEqualTo(400);
        assertThat(kept).isEqualTo(chosen);
        JsonNode changes = kept.path("timeZoneRules").path("changes");
        assertThat(
            changes
                .path(changes.size() - 1)
                .path("offset")
                .asInt()
        ).isEqualTo(7 * 3600);
        assertThat(others.path("timeZone").isNull()).isTrue();
        assertThat(this.auditEvents()).isEqualTo(audited);
    }

    /// Verifies that settings saved at the same moment do not overwrite each other.
    /// Given: Users who saved no setting yet, so that each request would create the same row.
    /// Expect: language, theme color and time zone are all stored.
    @Tag("testcase:GENERAL-TC-0047:_yCebd69")
    @RepeatedTest(5)
    @Tag("requirement:GENERAL-FR-0002")
    @Tag("requirement:GENERAL-FR-0003")
    @Tag("requirement:GENERAL-FR-0004")
    @DisplayName("stores settings that are saved at the same moment")
    void shouldStoreEverySettingWhenSavedAtTheSameMoment() throws Exception {
        // Arrange
        String user = this.token(this.createUser());
        List<String> changes = List.of(
            "{\"language\":\"ja\"}",
            "{\"themeColor\":\"blue\"}",
            "{\"timeZone\":\"Asia/Tokyo\"}"
        );
        CountDownLatch start = new CountDownLatch(1);

        // Act
        List<Integer> statuses = new ArrayList<>();
        try (ExecutorService executor = Executors.newFixedThreadPool(changes.size())) {
            List<Future<Integer>> pending = new ArrayList<>();
            for (String change : changes) {
                pending.add(
                    executor.submit(() -> {
                        start.await();
                        return this.request("PATCH", SETTINGS, user, change).statusCode();
                    })
                );
            }
            start.countDown();
            for (Future<Integer> status : pending) {
                statuses.add(status.get());
            }
        }
        JsonNode saved = data(this.request("GET", SETTINGS, user, null));

        // Assert
        assertThat(statuses).containsOnly(200);
        assertThat(saved.path("language").asString()).isEqualTo("ja");
        assertThat(saved.path("themeColor").asString()).isEqualTo("blue");
        assertThat(saved.path("timeZone").asString()).isEqualTo("Asia/Tokyo");
    }

    /// Verifies that everyone can load the list to choose from.
    /// Given: a User without any permission, and a request without a token.
    /// Expect: the User gets every place once with its former names and must not store the response; the other request
    /// is refused.
    @Tag("testcase:GENERAL-TC-0035:3AVp1rY_")
    @Test
    @Tag("requirement:GENERAL-FR-0004")
    @DisplayName("lists the time zones for any signed-in user")
    void shouldListTimeZonesWhenUserHasNoPermission() throws Exception {
        // Arrange
        String user = this.token(this.createUser());

        // Act
        HttpResponse<String> response = this.request("GET", SETTINGS + "/time-zones", user, null);
        HttpResponse<String> anonymous = this.request("GET", SETTINGS + "/time-zones", "none", null);

        // Assert
        assertThat(anonymous.statusCode()).isEqualTo(401);
        assertThat(response.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        JsonNode place = JSON.missingNode();
        for (JsonNode zone : data(response)) {
            assertThat(zone.path("name").asString()).isNotEqualTo("Asia/Saigon");
            if (zone.path("name").asString().equals("Asia/Ho_Chi_Minh")) {
                place = zone;
            }
        }
        assertThat(place.path("formerNames").path(0).asString()).isEqualTo("Asia/Saigon");
        assertThat(place.path("offset").asInt()).isEqualTo(7 * 3600);
    }

    /// Verifies the saved orders of discussions and comments.
    /// Given: two Users who chose nothing.
    /// Expect: both orders are newest first; one User's choice changes only that order of that User; an unknown order
    /// changes nothing.
    @Test
    @Tag("requirement:TICKET-FR-0012")
    @DisplayName("keeps each user's own orders of discussions and comments")
    void shouldKeepOwnOrdersWhenUserChoosesOne() throws Exception {
        // Arrange
        String user = this.token(this.createUser());
        String other = this.token(this.createUser());

        // Act
        JsonNode initial = data(this.request("GET", SETTINGS, user, null));
        this.request("PATCH", SETTINGS, user, "{\"commentOrder\":\"asc\"}");
        HttpResponse<String> refused = this.request("PATCH", SETTINGS, user, "{\"discussionOrder\":\"latest\"}");
        JsonNode kept = data(this.request("GET", SETTINGS, user, null));
        JsonNode others = data(this.request("GET", SETTINGS, other, null));

        // Assert
        assertThat(initial.path("commentOrder").asString()).isEqualTo("desc");
        assertThat(initial.path("discussionOrder").asString()).isEqualTo("desc");
        assertThat(refused.statusCode()).isBetween(400, 422);
        assertThat(kept.path("commentOrder").asString()).isEqualTo("asc");
        assertThat(kept.path("discussionOrder").asString()).isEqualTo("desc");
        assertThat(others.path("commentOrder").asString()).isEqualTo("desc");
    }

    /// Verifies that the retention of deleted comments is not open to everyone.
    /// Given: a User without any permission.
    /// Expect: reading and changing the setting are refused.
    @Test
    @Tag("requirement:TICKET-FR-0015")
    @DisplayName("refuses the comment retention setting to a user without permission")
    void shouldRefuseRetentionWhenUserHasNoPermission() throws Exception {
        // Arrange
        String user = this.token(this.createUser());
        String path = "/api/v0/configuration/comment-retention";

        // Act + Assert
        assertThat(this.request("GET", path, user, null).statusCode()).isEqualTo(403);
        assertThat(this.request("PATCH", path, user, "{\"days\":30}").statusCode()).isEqualTo(403);
    }

    private long auditEvents() {
        Long count = this.jdbc.queryForObject("SELECT count(*) FROM audit_logs", Long.class);
        return count == null ? 0 : count;
    }

    private static JsonNode data(HttpResponse<String> response) {
        assertThat(response.statusCode()).isEqualTo(200);
        return JSON.readTree(response.body()).path("data");
    }

    private AuthenticationInfo createUser() {
        String username = "time-zone-" + UUID.randomUUID().toString().replace("-", "");
        UUID id = this.api()
            .users()
            .create(new CreateUserRequest(username, Set.of(), "Time", "Zone", Set.of(), Set.of()));
        return this.users.findForAuthentication(id).orElseThrow();
    }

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
}
