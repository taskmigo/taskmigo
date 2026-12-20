package io.taskmigo.web.api.v1.timezone;

import static org.assertj.core.api.Assertions.assertThat;

import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import java.time.Instant;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

class TimeZoneApiIntegrationTest extends ApiIntegrationTestSupport {

    private final NimbusJwtEncoder encoder;

    TimeZoneApiIntegrationTest(JWKSource<SecurityContext> keys) {
        this.encoder = new NimbusJwtEncoder(keys);
    }

    @Test
    @DisplayName("persists only the authenticated user's confirmed timezone")
    void shouldPersistOwnPreference() {
        RestClient alice = this.humanClient();
        RestClient bob = this.humanClient();

        assertThat(read(alice).path("timeZone").asString()).isEqualTo("UTC");
        assertThat(
            alice
                .put()
                .uri("/api/v1/me/timezone")
                .contentType(MediaType.APPLICATION_JSON)
                .body("{\"timeZone\":\"Asia/Ho_Chi_Minh\"}")
                .retrieve()
                .toBodilessEntity()
                .getStatusCode()
                .value()
        ).isEqualTo(200);
        assertThat(read(alice).path("timeZone").asString()).isEqualTo("Asia/Ho_Chi_Minh");
        assertThat(read(bob).path("timeZone").asString()).isEqualTo("UTC");

        int invalidStatus = alice
            .put()
            .uri("/api/v1/me/timezone")
            .contentType(MediaType.APPLICATION_JSON)
            .body("{\"timeZone\":\"+07:00\"}")
            .exchange((request, response) -> response.getStatusCode().value());
        assertThat(invalidStatus).isEqualTo(400);
        assertThat(read(alice).path("timeZone").asString()).isEqualTo("Asia/Ho_Chi_Minh");
    }

    @Test
    @DisplayName("catalog provides the Java TZDB version and no-store headers without management permissions")
    void shouldReturnUncachedCatalog() {
        var response = this.humanClient().get().uri("/api/v1/timezones").retrieve().toEntity(JsonNode.class);
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getHeaders().getCacheControl()).contains("no-store");
        JsonNode body = Objects.requireNonNull(response.getBody());
        assertThat(body.path("tzdbVersion").asString()).isNotBlank();
        assertThat(body.path("referenceInstant").asString()).isNotBlank();
        assertThat(body.path("timezones").get(0).path("id").asString()).isEqualTo("UTC");
        assertThat(body.path("timezones").get(0).path("offset").asString()).isEqualTo("+00:00");
        assertThat(this.api().getStatus("/api/v1/timezones")).isEqualTo(403);
    }

    @Test
    @DisplayName("conversion identifies gap and overlap occurrences independently of the client")
    void shouldConvertLocalTimes() {
        JsonNode result = Objects.requireNonNull(
            this.humanClient()
                .post()
                .uri("/api/v1/timezones/convert")
                .contentType(MediaType.APPLICATION_JSON)
                .body(
                    """
                    {
                      "timeZone": "America/New_York",
                      "localTimes": ["2026-03-08T02:30:00", "2026-11-01T01:30:00"]
                    }
                    """
                )
                .retrieve()
                .body(JsonNode.class)
        );
        assertThat(result.path("localTimes").get(0).path("occurrences").size()).isZero();
        assertThat(result.path("localTimes").get(1).path("occurrences").size()).isEqualTo(2);
        assertThat(result.path("localTimes").get(1).path("occurrences").get(0).path("offset").asString()).isEqualTo(
            "-04:00"
        );
        assertThat(result.path("localTimes").get(1).path("occurrences").get(1).path("offset").asString()).isEqualTo(
            "-05:00"
        );
    }

    private static JsonNode read(RestClient client) {
        return Objects.requireNonNull(client.get().uri("/api/v1/me/timezone").retrieve().body(JsonNode.class));
    }

    private RestClient humanClient() {
        String username = "timezone-" + UUID.randomUUID();
        UUID id = this.api()
            .users()
            .create(
                new CreateUserRequest(username, Set.of(username + "@example.com"), "Time", "Zone", Set.of(), Set.of())
            );
        Instant now = Instant.now();
        String token = this.encoder
            .encode(
                JwtEncoderParameters.from(
                    JwtClaimsSet.builder()
                        .subject(username)
                        .issuedAt(now)
                        .expiresAt(now.plusSeconds(300))
                        .claim("principal_type", "user")
                        .claim("user_id", id.toString())
                        .claim("principal_username", username)
                        .build()
                )
            )
            .getTokenValue();
        return RestClient.builder()
            .baseUrl("http://localhost:" + this.port())
            .defaultHeader("Authorization", "Bearer " + token)
            .build();
    }
}
