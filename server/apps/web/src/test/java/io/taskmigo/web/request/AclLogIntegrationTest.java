package io.taskmigo.web.request;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.zaxxer.hikari.HikariDataSource;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.log.application.api.AclLogPrivacy;
import io.taskmigo.authorization.log.application.api.AclLogRetention;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import io.taskmigo.ticket.type.application.api.TicketFieldSpec;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Tag("issue:633")
@TestPropertySource(properties = "taskmigo.acl-log.recording=true")
class AclLogIntegrationTest extends ApiIntegrationTestSupport {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Duration PATIENCE = Duration.ofSeconds(15);

    private final TicketTypeService ticketTypes;
    private final TicketFieldService ticketFields;
    private final TicketService tickets;
    private final SubjectGrantAssignmentService grants;
    private final AclLogRetention retention;
    private final AclLogPrivacy privacy;
    private final JdbcTemplate jdbc;
    private final HikariDataSource connections;

    AclLogIntegrationTest(
        TicketTypeService ticketTypes,
        TicketFieldService ticketFields,
        TicketService tickets,
        SubjectGrantAssignmentService grants,
        AclLogRetention retention,
        AclLogPrivacy privacy,
        JdbcTemplate jdbc,
        HikariDataSource connections
    ) {
        this.ticketTypes = ticketTypes;
        this.ticketFields = ticketFields;
        this.tickets = tickets;
        this.grants = grants;
        this.retention = retention;
        this.privacy = privacy;
        this.jdbc = jdbc;
        this.connections = connections;
    }

    /// Entries are written in order, so once the last request is stored the background writer is idle.
    @AfterEach
    void waitForWriter() {
        this.entry(this.send(HttpMethod.GET, "/api/v0/groups", null));
        await()
            .atMost(PATIENCE)
            .until(() -> this.connections.getHikariPoolMXBean().getActiveConnections() == 0);
    }

    /**
     * Verifies an entry explains why one Ticket was visible.
     *
     * Given: a Ticket with a custom Field, an Object Allow that applies to every Ticket and another that compares the
     * custom Field with a value that the Ticket does not have.
     * Expect: the entry has the identifier from the response, the User, the Ticket with only the compared value, every
     * evaluated Statement, and the one that decided.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @Tag("requirement:AUTHORIZATION-AC-0015")
    @DisplayName("explains why a ticket was visible")
    void shouldExplainDecisionWhenOneObjectIsRead() {
        // Arrange
        UUID ticket = this.ticket("Printer", 5);
        UUID unmatched = this.grant("allow", "object", "GET", "/api/v0/tickets/[^/]+", "object.score > 7");

        // Act
        ResponseEntity<String> response = this.send(HttpMethod.GET, "/api/v0/tickets/" + ticket, null);
        Map<String, @Nullable Object> entry = this.entry(response);

        // Assert
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(entry)
            .containsEntry("actor_id", this.systemUserId())
            .containsEntry("actor_username", "system")
            .containsEntry("method", "GET")
            .containsEntry("path", "/api/v0/tickets/" + ticket)
            .containsEntry("response_status", 200)
            .containsEntry("allowed", true)
            .containsEntry("decided_in", "OBJECT")
            .containsEntry("object_state", "FOUND")
            .containsEntry("object_id", ticket);
        assertThat(entry.get("actor_name")).asString().isNotBlank();
        assertThat(json(entry, "object_values_json")).isEqualTo(JSON.readTree("{\"score\":5}"));
        assertThat(this.evaluation(entry, unmatched).path("outcome").asString()).isEqualTo("DOES_NOT_MATCH");
        assertThat(this.evaluation(entry, unmatched).path("decides").asBoolean()).isFalse();
        assertThat(this.deciding(entry)).containsExactly("system_tickets_read_full_access");
    }

    /**
     * Verifies a refused request keeps its input without its secrets.
     *
     * Given: a Request Deny for creating Groups, and a request with a browser address, cookies, a credential in the
     * URL and a body that the refusing server never read.
     * Expect: the entry names the Deny as the decision and shows address, header names, cookie names and body keys,
     * while tokens, cookie values and free text are masked.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @Tag("requirement:AUTHORIZATION-FR-0013")
    @Tag("requirement:AUTHORIZATION-AC-0015")
    @DisplayName("records a refused request with its masked input")
    void shouldRecordMaskedInputWhenRequestIsRefused() {
        // Arrange
        this.grant("deny", "request", "POST", "/api/v0/groups", "return true;");
        String url = "https://app.example/api/bff/v0/groups?page=2&token=url-secret";

        // Act
        ResponseEntity<String> response = this.api().send(
            HttpMethod.POST,
            "/api/v0/groups?page=2&token=url-secret",
            Map.of(
                AclLogFilter.ORIGINAL_URL,
                url,
                AclLogFilter.COOKIES,
                "taskmigo_session=cookie-secret",
                RequestIds.HEADER,
                "chosen-by-the-browser"
            ),
            "{\"code\":\"team\",\"name\":\"Body secret\"}"
        );
        Map<String, @Nullable Object> entry = this.entry(response);

        // Assert
        assertThat(response.getStatusCode().value()).isEqualTo(403);
        assertThat(entry)
            .containsEntry("allowed", false)
            .containsEntry("decided_in", "REQUEST")
            .containsEntry("object_state", "NONE")
            .containsEntry("response_status", 403);
        assertThat(this.deciding(entry)).singleElement().asString().startsWith("deny-");
        assertThat(entry.get("url")).asString().startsWith("https://app.example/api/bff/v0/groups?");
        assertThat(entry.get("cookies")).asString().startsWith("taskmigo_session=[masked:");
        assertThat(json(entry, "request_body_json").has("name")).isTrue();
        assertThat(json(entry, "request_headers_json").toString())
            .contains("authorization")
            .doesNotContain("x-taskmigo");
        assertThat(json(entry, "response_headers_json").toString()).contains("x-request-id");
        assertThat(entry.toString()).doesNotContain("url-secret", "cookie-secret", "Body secret", "Bearer ey");
    }

    /**
     * Verifies a change is judged on the object as it was before the change.
     *
     * Given: a Ticket titled Before and an Object Allow for updates that requires this title.
     * Expect: after the request renamed the Ticket, the entry shows the old title and the Allow as matching.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @DisplayName("keeps the values from before a change")
    void shouldKeepValuesFromBeforeWhenObjectIsChanged() {
        // Arrange
        UUID ticket = this.ticket("Before", 1);
        UUID allow = this.grant("allow", "object", "PATCH", "/api/v0/tickets/[^/]+", "object.title == \"Before\"");

        // Act
        ResponseEntity<String> response = this.send(
            HttpMethod.PATCH,
            "/api/v0/tickets/" + ticket,
            "{\"title\":\"After\"}"
        );
        Map<String, @Nullable Object> entry = this.entry(response);

        // Assert
        assertThat(response.getStatusCode().is2xxSuccessful()).as(response.getBody()).isTrue();
        assertThat(json(entry, "object_values_json").path("title").asString()).isEqualTo("Before");
        assertThat(this.evaluation(entry, allow).path("outcome").asString()).isEqualTo("ALLOWS");
    }

    /**
     * Verifies entries tell a filtered collection, a hidden object and a missing object apart.
     *
     * Given: a Ticket that an Object Deny hides, its list, and an identifier that no Ticket has.
     * Expect: the list is allowed without an outcome per Statement, the hidden Ticket is refused by the Deny although
     * its response equals the one for the missing Ticket, and the missing Ticket is recorded as missing.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @DisplayName("tells filtered, hidden and missing objects apart")
    void shouldTellObjectsApartWhenResponseDoesNot() {
        // Arrange
        UUID ticket = this.ticket("Hidden", 1);
        UUID deny = this.grant("deny", "object", "GET", "/api/v0/tickets/[^/]+", "object.title == \"Hidden\"");

        // Act
        ResponseEntity<String> hiddenResponse = this.send(HttpMethod.GET, "/api/v0/tickets/" + ticket, null);
        ResponseEntity<String> missingResponse = this.send(
            HttpMethod.GET,
            "/api/v0/tickets/" + UUID.randomUUID(),
            null
        );
        Map<String, @Nullable Object> list = this.entry(this.send(HttpMethod.GET, "/api/v0/tickets", null));
        Map<String, @Nullable Object> hidden = this.entry(hiddenResponse);
        Map<String, @Nullable Object> missing = this.entry(missingResponse);

        // Assert
        assertThat(hiddenResponse.getStatusCode()).isEqualTo(missingResponse.getStatusCode());
        assertThat(hidden).containsEntry("object_state", "FOUND").containsEntry("allowed", false);
        assertThat(this.evaluation(hidden, deny).path("decides").asBoolean()).isTrue();
        assertThat(missing).containsEntry("object_state", "MISSING").containsEntry("allowed", true);
        assertThat(list).containsEntry("object_state", "COLLECTION").containsEntry("allowed", true);
        assertThat(json(list, "evaluations_json").findValues("outcome")).anyMatch(JsonNode::isNull);
    }

    /**
     * Verifies requests that Access Control does not decide leave no entry but still get an identifier.
     *
     * Given: a request without an access token.
     * Expect: the response has an identifier, and no entry exists once a later request has been stored.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0013")
    @DisplayName("records only requests that access control decided")
    void shouldNotRecordWhenAccessControlDoesNotDecide() {
        // Act
        ResponseEntity<String> anonymous = Objects.requireNonNull(
            RestClient.create("http://localhost:" + this.port())
                .get()
                .uri("/api/v0/groups")
                .exchange((_, response) ->
                    ResponseEntity.status(response.getStatusCode()).headers(response.getHeaders()).body("")
                )
        );
        this.entry(this.send(HttpMethod.GET, "/api/v0/groups", null));

        // Assert
        assertThat(anonymous.getStatusCode().value()).isEqualTo(401);
        assertThat(this.rows(requestId(anonymous))).isEmpty();
    }

    /**
     * Verifies the log keeps no personal data of a User who is deleted for good.
     *
     * Given: zero retention, an Object Statement that compares usernames, and a User who was read and is then deleted.
     * Expect: neither the earlier entry nor the entry of the deletion itself contains the username.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0014")
    @DisplayName("forgets a user who is deleted for good")
    void shouldForgetUserWhenUserIsDeletedForGood() {
        // Arrange
        this.api().patchJson("/api/v0/configuration", "{\"retention\":{\"user\":\"P0D\"}}");
        String username = "forget-" + UUID.randomUUID();
        UUID user = this.api()
            .users()
            .create(
                new CreateUserRequest(username, Set.of(username + "@example.com"), "For", "Get", Set.of(), Set.of())
            );
        this.grant("allow", "object", "GET", "/api/v0/users/[^/]+", "object.username != \"nobody\"");
        this.grant("allow", "object", "DELETE", "/api/v0/users/[^/]+", "object.username != \"nobody\"");
        ResponseEntity<String> read = this.send(HttpMethod.GET, "/api/v0/users/" + user, null);
        assertThat(this.entry(read).toString()).contains(username);

        // Act
        ResponseEntity<String> deletion = this.send(HttpMethod.DELETE, "/api/v0/users/" + user, null);

        // Assert
        assertThat(deletion.getStatusCode().is2xxSuccessful()).as(deletion.getBody()).isTrue();
        assertThat(this.entry(deletion).toString()).contains(user.toString()).doesNotContain(username);
        assertThat(this.entry(read).toString()).contains(user.toString()).doesNotContain(username);
    }

    /**
     * Verifies entries of a forgotten actor stay without their names, and old entries are deleted.
     *
     * Given: a recorded request of the system User.
     * Expect: forgetting the User clears username and name but keeps the identifier, a cutoff before the request keeps
     * the entry, and a cutoff after it deletes the entry.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0014")
    @DisplayName("forgets actors and deletes old entries")
    void shouldForgetActorAndDeleteEntriesWhenAsked() {
        // Arrange
        ResponseEntity<String> response = this.send(HttpMethod.GET, "/api/v0/groups", null);
        this.entry(response);

        // Act + Assert
        this.privacy.forgetUser(this.systemUserId());
        assertThat(this.entry(response))
            .containsEntry("actor_id", this.systemUserId())
            .containsEntry("actor_username", null)
            .containsEntry("actor_name", null);

        this.retention.deleteBefore(Instant.now().minus(Duration.ofHours(1)));
        assertThat(this.rows(requestId(response))).hasSize(1);

        this.retention.deleteBefore(Instant.now().plusSeconds(1));
        assertThat(this.rows(requestId(response))).isEmpty();
    }

    private ResponseEntity<String> send(HttpMethod method, String path, @Nullable String json) {
        return this.api().send(method, path, Map.of(), json);
    }

    private static UUID requestId(ResponseEntity<String> response) {
        return UUID.fromString(Objects.requireNonNull(response.getHeaders().getFirst(RequestIds.HEADER)));
    }

    private Map<String, @Nullable Object> entry(ResponseEntity<String> response) {
        UUID id = requestId(response);
        return await()
            .atMost(PATIENCE)
            .until(() -> this.rows(id), rows -> !rows.isEmpty())
            .getFirst();
    }

    private List<Map<String, @Nullable Object>> rows(UUID requestId) {
        return this.jdbc.queryForList("select * from acl_log_entries where request_id = ?", requestId);
    }

    private static JsonNode json(Map<String, @Nullable Object> entry, String column) {
        return JSON.readTree(Objects.requireNonNull(entry.get(column)).toString());
    }

    private JsonNode evaluation(Map<String, @Nullable Object> entry, UUID statement) {
        UUID version = this.jdbc.queryForObject(
            "select id from acl_log_statements where statement_id = ?",
            UUID.class,
            statement
        );
        return json(entry, "evaluations_json")
            .valueStream()
            .filter(evaluation -> evaluation.path("version").asString().equals(String.valueOf(version)))
            .findFirst()
            .orElseThrow();
    }

    private List<@Nullable String> deciding(Map<String, @Nullable Object> entry) {
        return json(entry, "evaluations_json")
            .valueStream()
            .filter(evaluation -> evaluation.path("decides").asBoolean())
            .map(evaluation ->
                this.jdbc.queryForObject(
                    "select code from acl_log_statements where id = ?",
                    String.class,
                    UUID.fromString(evaluation.path("version").asString())
                )
            )
            .toList();
    }

    /// Creates a Statement and adds it to what the system User already has directly.
    private UUID grant(String effect, String scope, String method, String path, String policy) {
        UUID id = this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    effect + "-" + UUID.randomUUID(),
                    null,
                    effect,
                    scope,
                    new StatementTarget(new StatementApiTarget(method, path)),
                    policy
                )
            );
        List<@Nullable UUID> direct = this.jdbc.queryForList(
            "select statement_id from subject_statement_bindings where subject_id = ?",
            UUID.class,
            this.systemUserId()
        );
        List<UUID> all = Stream.concat(direct.stream(), Stream.of(id)).map(Objects::requireNonNull).toList();
        DirectStatements.replace(this.grants, this.systemUserId(), all);
        return id;
    }

    private UUID ticket(String title, int score) {
        UUID field = this.ticketFields.create("score", Map.of("en", "Score"), TicketFieldType.NUMBER).id();
        UUID type = this.ticketTypes
            .create("scored", "Scored", List.of(new TicketFieldSpec(field, null, false, Map.of())))
            .id();
        return AuditContexts.call(
            AuditContext.system("test", AuditExecutor.test("web-test"), AuditCause.job("seed-ticket")),
            () -> this.tickets.create(type, title, "OPEN", Map.of("score", score), this.systemUserId(), null)
        );
    }

    private UUID systemUserId() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );
    }
}
