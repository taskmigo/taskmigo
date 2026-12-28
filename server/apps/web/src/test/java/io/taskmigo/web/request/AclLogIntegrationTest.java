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
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import io.taskmigo.ticket.type.application.api.TicketFieldSpec;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DefaultOrganizationAccess;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateGroupRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateRoleRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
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

@TestPropertySource(properties = "taskmigo.acl-log.recording=true")
@Tag("feature/access")
@Tag("feature/tickets")
class AclLogIntegrationTest extends ApiIntegrationTestSupport {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Duration PATIENCE = Duration.ofSeconds(15);

    private final TicketTypeService ticketTypes;
    private final TicketFieldService ticketFields;
    private final TicketService tickets;
    private final SubjectGrantAssignmentService grants;
    private final AccessScopeProvisioningService access;
    private final AclLogRetention retention;
    private final AclLogPrivacy privacy;
    private final JdbcTemplate jdbc;
    private final HikariDataSource connections;

    AclLogIntegrationTest(
        TicketTypeService ticketTypes,
        TicketFieldService ticketFields,
        TicketService tickets,
        SubjectGrantAssignmentService grants,
        AccessScopeProvisioningService access,
        AclLogRetention retention,
        AclLogPrivacy privacy,
        JdbcTemplate jdbc,
        HikariDataSource connections
    ) {
        this.ticketTypes = ticketTypes;
        this.ticketFields = ticketFields;
        this.tickets = tickets;
        this.grants = grants;
        this.access = access;
        this.retention = retention;
        this.privacy = privacy;
        this.jdbc = jdbc;
        this.connections = connections;
    }

    @BeforeEach
    void setUpDefaultOrganization() {
        DefaultOrganizationAccess.setUp(this.access, this.api());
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
    @Tag("testcase:ACCESS-TC-0067:m585ovCm")
    @Tag("testcase:ACCESS-TC-0080:-ctrAIK7")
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
     * Verifies a deletion that was permitted is not explained as refused because the object is gone by then.
     *
     * Given: Roles and Groups with a Deny for their deletion that asks for the Roles which they bring.
     * Expect: they are deleted, and the entry says that the request was allowed and shows no failed Statement.
     */
    @Tag("testcase:ACCESS-TC-0282:JUs8q29X")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @DisplayName("records a permitted deletion as allowed")
    void shouldRecordAllowedWhenRuleAsksForDeletedRole() {
        // Arrange
        String code = "gone-" + UUID.randomUUID();
        UUID role = this.api()
            .roles()
            .create(new CreateRoleRequest(code, null, Set.of()));
        UUID group = this.api()
            .groups()
            .create(new CreateGroupRequest(code, null, Set.of(), Set.of()));
        String asks = "return \"secret\" in %s([request.pathVariables.%s]);";
        this.grant("deny", "request", "DELETE", "/api/v0/roles/.*", asks.formatted("rolesOfRoles", "roleId"));
        this.grant("deny", "request", "DELETE", "/api/v0/groups/.*", asks.formatted("rolesOfGroups", "groupId"));

        for (String path : List.of("/api/v0/roles/" + role, "/api/v0/groups/" + group)) {
            // Act
            ResponseEntity<String> response = this.send(HttpMethod.DELETE, path, null);
            Map<String, @Nullable Object> entry = this.entry(response);

            // Assert
            assertThat(response.getStatusCode().is2xxSuccessful()).as(response.getBody()).isTrue();
            assertThat(entry).containsEntry("allowed", true);
            assertThat(json(entry, "evaluations_json").findValuesAsString("outcome"))
                .isNotEmpty()
                .doesNotContain("FAILS");
        }
    }

    /**
     * Verifies the log names the Statement that could not tell which Roles an id brings.
     *
     * Given: a Deny that asks for the Roles of the ids in the body, and requests with a Role or a Group that does not
     * exist.
     * Expect: each request is refused, and the entry shows that this Deny failed and decided.
     */
    @Tag("testcase:ACCESS-TC-0283:vBNkcvQ5")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @DisplayName("[#739] names the rule that failed for an unknown role or group")
    void shouldNameFailedRuleWhenIdIsUnknown() {
        for (String list : List.of("roleIds", "groupIds")) {
            // Arrange
            String function = list.equals("roleIds") ? "rolesOfRoles" : "rolesOfGroups";
            UUID deny = this.grant(
                "deny",
                "request",
                "POST",
                "/api/v0/groups",
                "return \"secret\" in " + function + "(request.body." + list + ");"
            );
            String body = "{\"code\":\"new\",\"displayName\":\"New\",\"" + list + "\":[\"" + UUID.randomUUID() + "\"]}";

            // Act
            ResponseEntity<String> response = this.send(HttpMethod.POST, "/api/v0/groups", body);
            Map<String, @Nullable Object> entry = this.entry(response);

            // Assert
            assertThat(response.getStatusCode().value()).isEqualTo(403);
            assertThat(entry).containsEntry("allowed", false).containsEntry("decided_in", "REQUEST");
            assertThat(this.evaluation(entry, deny).path("outcome").asString()).isEqualTo("FAILS");
            assertThat(this.evaluation(entry, deny).path("decides").asBoolean()).isTrue();
        }
    }

    /**
     * Verifies a Statement that was stored before its list was checked never lets a request through.
     *
     * Given: a stored Deny whose condition misspells the list of Roles, and a request that does not send any list.
     * Expect: the request is refused, and the entry shows that this Deny failed and decided.
     */
    @Tag("testcase:ACCESS-TC-0291:CIGS08GM")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("[#739] refuses requests when a stored rule misspells a list")
    void shouldRefuseAndNameRuleWhenStoredListIsMisspelled() {
        // Arrange
        UUID deny = this.grant(
            "deny",
            "request",
            "POST",
            "/api/v0/groups",
            "return \"secret\" in rolesOfRoles(request.body.roleIds);"
        );
        this.jdbc.update("update statements set policy = replace(policy, 'roleIds', 'roleId') where id = ?", deny);

        // Act
        ResponseEntity<String> response = this.send(
            HttpMethod.POST,
            "/api/v0/groups",
            "{\"code\":\"new\",\"displayName\":\"New\"}"
        );
        Map<String, @Nullable Object> entry = this.entry(response);

        // Assert
        assertThat(response.getStatusCode().value()).isEqualTo(403);
        assertThat(this.evaluation(entry, deny).path("outcome").asString()).isEqualTo("FAILS");
        assertThat(this.evaluation(entry, deny).path("decides").asBoolean()).isTrue();
    }

    /// Verifies that a request about one Role or one Group is recorded with the values that a Statement compared.
    ///
    /// Given: a Role and a Group, each read and renamed.
    /// Expect: each of the four requests has an entry that found the object.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @DisplayName("records requests about one role or group")
    void shouldFindObjectWhenRoleOrGroupIsAddressed() {
        String code = "recorded-" + UUID.randomUUID();
        String role =
            "/api/v0/roles/" +
            this.api()
                .roles()
                .create(new CreateRoleRequest(code, null, Set.of()));
        String group =
            "/api/v0/groups/" +
            this.api()
                .groups()
                .create(new CreateGroupRequest(code, null, Set.of(), Set.of()));
        this.grant("allow", "object", "*", "/api/v0/(roles|groups)/[^/]+", "object.code == \"" + code + "\"");

        for (String path : List.of(role, group)) {
            for (ResponseEntity<String> response : List.of(
                this.send(HttpMethod.GET, path, null),
                this.send(HttpMethod.PATCH, path, "{\"displayName\":\"Renamed\"}")
            )) {
                assertThat(response.getStatusCode().value()).isEqualTo(200);
                Map<String, @Nullable Object> entry = this.entry(response);
                assertThat(entry).containsEntry("object_state", "FOUND").containsEntry("decided_in", "OBJECT");
                assertThat(json(entry, "object_values_json")).isEqualTo(JSON.readTree("{\"code\":\"" + code + "\"}"));
            }
        }
    }

    /**
     * Verifies a change is judged on the object as it was before the change.
     *
     * Given: a Ticket titled Before and an Object Allow for updates that requires this title.
     * Expect: after the request renamed the Ticket, the entry shows the old title and the Allow as matching.
     */
    @Tag("testcase:ACCESS-TC-0069:7Go8ea06")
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
    @Tag("testcase:TICKETS-TC-0040:dDDgGj-D")
    @Tag("testcase:ACCESS-TC-0068:pPvv-0US")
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
    @Tag("testcase:ACCESS-TC-0075:cyyy3lFU")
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
    @Tag("testcase:ACCESS-TC-0074:BqJMgfdE")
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

    /**
     * Verifies an operator can read why a request was refused.
     *
     * Given: a User update that a Request Deny refuses, while the actor also holds an Object Statement for User updates
     * and Statements for another path and another method.
     * Expect: the log lists the request; its detail has the masked input; the Deny comes first
     * among the Statements that took part, with its own content and source; the others say why they did not.
     */
    @Tag("testcase:ACCESS-TC-0076:dnDpeySw")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0015")
    @Tag("requirement:AUTHORIZATION-AC-0015")
    @DisplayName("shows an operator why a request was refused")
    void shouldExplainRefusalWhenOperatorReadsTheLog() {
        // Arrange
        String path = "/api/v0/users/" + UUID.randomUUID();
        UUID deny = this.grant("deny", "request", "PATCH", "/api/v0/users/.*", "return true;");
        UUID unreached = this.grant("allow", "object", "PATCH", "/api/v0/users/.*", "true");
        UUID otherPath = this.grant("allow", "request", "PATCH", "/api/v0/groups/.*", "return true;");
        UUID otherMethod = this.allowReading();
        ResponseEntity<String> refused = this.send(HttpMethod.PATCH, path, "{\"password\":\"new-secret\"}");
        UUID id = requestId(refused);
        this.entry(refused);

        // Act
        JsonNode list = this.read("?filterBy=object.path == \"" + path + "\" && object.allowed == false");
        String detailBody = this.api().get("/api/v0/acl-logs/" + id);
        JsonNode detail = JSON.readTree(detailBody).path("data");
        JsonNode tookPart = this.read("/" + id + "/statements?tookPart=true");
        JsonNode others = this.read("/" + id + "/statements?tookPart=false&pageSize=100");

        // Assert
        assertThat(list.path("data")).singleElement().isEqualTo(detail.path("entry"));
        assertThat(detail.path("entry").path("id").asString()).isEqualTo(id.toString());
        assertThat(detail.path("entry").path("status").asInt()).isEqualTo(403);
        assertThat(detail.path("roles").isArray()).isTrue();
        assertThat(detail.path("object").path("state").asString()).isEqualTo("NONE");
        assertThat(detail.path("input").path("requestHeaders").findValuesAsString("name")).contains("authorization");
        assertThat(detailBody).contains("password").doesNotContain("new-secret");
        assertThat(detail.path("statements").path("deciding").asInt()).isEqualTo(1);
        assertThat(detail.path("statements").path("tookPart").asInt()).isEqualTo(total(tookPart));
        assertThat(detail.path("statements").path("didNotTakePart").asInt()).isEqualTo(total(others));

        JsonNode first = tookPart.path("data").path(0);
        assertThat(first.path("statement").path("id").asString()).isEqualTo(deny.toString());
        assertThat(first.path("statement").path("policy").asString()).isEqualTo("return true;");
        assertThat(first.path("result").asString()).isEqualTo("DENIES");
        assertThat(first.path("decides").asBoolean()).isTrue();
        assertThat(first.path("sources")).hasSize(1);
        assertThat(result(others, unreached)).isEqualTo("ALREADY_REFUSED");
        assertThat(result(others, otherPath)).isEqualTo("OTHER_PATH");
        assertThat(result(others, otherMethod)).isEqualTo("OTHER_METHOD");
    }

    /**
     * Verifies the Statements of a request are filtered, sorted and paged by the server.
     *
     * Given: a recorded request of a User with many Statements.
     * Expect: a filter on the result keeps only matching Statements, sorting by result and by code orders the whole
     * list, and pages do not overlap.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0015")
    @DisplayName("filters, sorts and pages the statements of a request")
    void shouldFilterSortAndPageWhenStatementsAreListed() {
        // Arrange
        this.allowReading();
        for (String method : List.of("POST", "PATCH")) {
            this.grant("allow", "request", method, "/api/v0/roles", "return true;");
        }
        this.grant("allow", "request", "GET", "/api/v0/roles", "return true;");
        ResponseEntity<String> response = this.send(HttpMethod.GET, "/api/v0/groups", null);
        this.entry(response);
        String statements = "/" + requestId(response) + "/statements?tookPart=false&pageSize=";

        // Act
        JsonNode filtered = this.read(statements + "100&filterBy=object.result == \"OTHER_PATH\"");
        JsonNode ofObjects = this.read(statements + "100&filterBy=object.scope == \"OBJECT\"");
        List<String> byResult = this.read(statements + "100&sortBy=-result")
            .path("data")
            .findValuesAsString("result");
        JsonNode firstPage = this.read(statements + "2&sortBy=-code");
        JsonNode secondPage = this.read(statements + "2&page=2&sortBy=-code");

        // Assert
        assertThat(filtered.path("data").findValuesAsString("result")).isNotEmpty().containsOnly("OTHER_PATH");
        assertThat(total(filtered)).isLessThan(total(firstPage));
        assertThat(ofObjects.path("data").findValuesAsString("scope")).isNotEmpty().containsOnly("OBJECT");
        assertThat(byResult).containsSubsequence("OTHER_METHOD", "OTHER_PATH").first().isEqualTo("OTHER_METHOD");
        assertThat(codes(firstPage, secondPage))
            .hasSize(4)
            .doesNotHaveDuplicates()
            .isSortedAccordingTo(Comparator.reverseOrder());
    }

    /**
     * Verifies Object Statements hide entries, and that reading the log is recorded like any other request.
     *
     * Given: a recorded request that the operator may read, and then an Object Deny for entries of the system User.
     * Expect: the first reading is recorded with the entry as its object; after the Deny, detail and Statements answer
     * as if the entry did not exist, and an unknown Request ID gets the same answer.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0015")
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @DisplayName("hides entries by object statements and records its own readers")
    void shouldHideEntryWhenObjectStatementDeniesIt() {
        // Arrange
        this.allowReading();
        for (String method : List.of("POST", "PATCH")) {
            this.grant("allow", "request", method, "/api/v0/roles", "return true;");
        }
        this.grant("allow", "request", "GET", "/api/v0/roles", "return true;");
        ResponseEntity<String> response = this.send(HttpMethod.GET, "/api/v0/groups", null);
        this.entry(response);
        String path = "/api/v0/acl-logs/" + requestId(response);

        // Act
        ResponseEntity<String> visible = this.send(HttpMethod.GET, path, null);
        Map<String, @Nullable Object> reading = this.entry(visible);
        this.grant(
            "deny",
            "object",
            "GET",
            "/api/v0/acl-logs/[^/]+(/statements)?",
            "object.actorUsername == \"system\""
        );

        // Assert
        assertThat(visible.getStatusCode().value()).isEqualTo(200);
        assertThat(reading)
            .containsEntry("object_state", "FOUND")
            .containsEntry("object_id", requestId(response))
            .containsEntry("allowed", true);
        assertThat(this.api().getStatus(path)).isEqualTo(404);
        assertThat(this.api().getStatus(path + "/statements?tookPart=true")).isEqualTo(404);
        assertThat(this.api().getStatus("/api/v0/acl-logs/" + UUID.randomUUID())).isEqualTo(404);
    }

    /// Lets the system User see every entry; the test data grants it nothing about the log.
    private UUID allowReading() {
        return this.grant("allow", "object", "GET", "/api/v0/acl-logs(/.*)?", "true");
    }

    private JsonNode read(String suffix) {
        return JSON.readTree(this.api().get("/api/v0/acl-logs" + suffix));
    }

    private static int total(JsonNode page) {
        return page.path("meta").path("pagination").path("offset").path("totalItems").asInt();
    }

    private static List<String> codes(JsonNode... pages) {
        return Stream.of(pages)
            .flatMap(page -> page.path("data").valueStream())
            .map(row -> row.path("statement").path("code").asString())
            .toList();
    }

    private static String result(JsonNode page, UUID statement) {
        return page
            .path("data")
            .valueStream()
            .filter(row -> row.path("statement").path("id").asString().equals(statement.toString()))
            .map(row -> row.path("result").asString())
            .findFirst()
            .orElse("");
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

    /// Creates a Statement and adds it to what the system User already has directly. One about Tickets counts in the default
    /// Organization.
    private UUID grant(String effect, String scope, String method, String path, String policy) {
        CreateStatementRequest statement = new CreateStatementRequest(
            effect + "-" + UUID.randomUUID(),
            null,
            effect,
            scope,
            new StatementTarget(new StatementApiTarget(method, path)),
            policy
        );
        UUID id = this.api()
            .statements()
            .create(
                path.startsWith("/api/v0/tickets")
                    ? statement.inOrganization(OWNER.organizationId().toString())
                    : statement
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
        UUID field = this.ticketFields.create(OWNER, "score", Map.of("en", "Score"), TicketFieldType.NUMBER).id();
        UUID type = this.ticketTypes
            .create(OWNER, "scored", "Scored", List.of(new TicketFieldSpec(field, null, false, Map.of())))
            .id();
        return AuditContexts.call(
            AuditContext.system("test", AuditExecutor.test("web-test"), AuditCause.job("seed-ticket")),
            () -> this.tickets.create(OWNER, type, title, "OPEN", Map.of("score", score), this.systemUserId(), null)
        );
    }

    private UUID systemUserId() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );
    }
}
