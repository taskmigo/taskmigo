package io.taskmigo.web.api.v0.ticket;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldStatus;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import io.taskmigo.ticket.type.application.api.TicketFieldSpec;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.ticket.type.domain.TicketTypeStatus;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Random;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.HttpClientErrorException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class TicketApiIntegrationTest extends ApiIntegrationTestSupport {

    private final TicketTypeService ticketTypes;
    private final TicketFieldService fieldService;
    private final TicketService tickets;
    private final JdbcTemplate jdbc;
    private final SubjectGrantAssignmentService grants;

    TicketApiIntegrationTest(
        TicketTypeService ticketTypes,
        TicketFieldService fieldService,
        TicketService tickets,
        JdbcTemplate jdbc,
        SubjectGrantAssignmentService grants
    ) {
        this.ticketTypes = ticketTypes;
        this.fieldService = fieldService;
        this.tickets = tickets;
        this.jdbc = jdbc;
        this.grants = grants;
    }

    @Test
    @DisplayName("Ticket Type management response keeps generic EAV ownership internal")
    void shouldHideSchemaDefinitionIdentityFromTicketTypeApi() {
        UUID typeId = this.ticketTypes.create("api-type-" + UUID.randomUUID(), "API Type", List.of()).id();

        String body = this.api().get("/api/v0/ticket-types/" + typeId);

        assertThat(body)
            .contains(typeId.toString())
            .contains("API Type")
            .contains("currentTemplate")
            .doesNotContain("schemaDefinitionId");
    }

    @Test
    @DisplayName("Ticket list accepts flat custom filter and sorting through the production HTTP query pipeline")
    void shouldFilterAndSortTicketsByFlatCustomField() {
        UUID actor = systemUserId();
        UUID typeId = typeWithFields(
            "api-query-" + UUID.randomUUID(),
            List.of(field("score", "Score", TicketFieldType.NUMBER, true))
        );
        this.seedTicket(typeId, "Low score", "OPEN", Map.of("score", 1), actor, null);
        this.seedTicket(typeId, "High score", "OPEN", Map.of("score", 3), actor, null);

        String body = this.api().get(
            "/api/v0/tickets?ticketTypeId=" + typeId + "&filterBy=object.score >= 2&sortBy=-score"
        );

        assertThat(body)
            .contains("High score")
            .contains("\"score\":3")
            .doesNotContain("Low score")
            .doesNotContain("fields.score");
    }

    @Test
    @DisplayName("query analysis is authorized independently and quick filters cannot be escaped by advanced OR")
    void shouldAuthorizeAnalysisAndConjoinIndependentFilters() {
        // Arrange
        String path = "/api/v0/language/analyze";
        String schemaPath = "/api/v0/language/schema";
        String ticketSchemaPath = schemaPath + "?context=tickets.list";
        String request = """
        {"context":"tickets.list","source":"object.title =="}
        """;
        UUID actor = systemUserId();
        UUID typeId = typeWithFields("analysis-" + UUID.randomUUID(), List.of());
        this.seedTicket(typeId, "Matching open", "OPEN", Map.of(), actor, null);
        this.seedTicket(typeId, "Excluded closed", "CLOSED", Map.of(), actor, null);

        // Act + Assert
        assertThat(this.api().postStatus(path, MediaType.APPLICATION_JSON, request)).isEqualTo(200);
        var ticketAnalysis = parse(this.api().postJsonResponse(path, request)).path("data");
        assertThat(ticketAnalysis.path("valid").asBoolean()).isFalse();
        var ticketSchema = parse(this.api().get(ticketSchemaPath)).path("data");
        assertThat(ticketSchema.path("fields").toString()).contains("object.title").doesNotContain("object.username");
        assertThat(ticketAnalysis.path("schemaRevision").asText()).isEqualTo(ticketSchema.path("revision").asText());
        assertThat(ticketAnalysis.has("completions")).isFalse();
        String userRequest = """
        {"context":"identity.users.list","source":"object.username"}
        """;
        var userSchema = parse(this.api().get(schemaPath + "?context=identity.users.list")).path("data");
        assertThat(userSchema.path("fields").toString()).contains("object.username").doesNotContain("object.title");
        assertThat(
            this.api().postStatus(
                path,
                MediaType.APPLICATION_JSON,
                """
                {"context":"tickets.read","source":"true"}
                """
            )
        ).isEqualTo(403);
        assertThat(this.api().getStatus(schemaPath + "?context=tickets.read")).isEqualTo(403);
        assertThat(
            this.api().get(
                "/api/v0/tickets?ticketTypeId=" +
                    typeId +
                    "&filterBy=true || false&quickFilterBy=object.status == \"OPEN\""
            )
        )
            .contains("Matching open")
            .doesNotContain("Excluded closed");

        UUID denyList = denyManagementMutation("GET", "/api/v0/tickets");
        DirectStatements.replace(this.grants, actor, List.of(denyList));
        try {
            assertThat(this.api().postStatus(path, MediaType.APPLICATION_JSON, request)).isEqualTo(403);
            assertThat(this.api().getStatus(ticketSchemaPath)).isEqualTo(403);
            assertThat(this.api().postStatus(path, MediaType.APPLICATION_JSON, userRequest)).isEqualTo(200);
        } finally {
            DirectStatements.replace(this.grants, actor, List.of());
        }

        UUID deny = denyManagementMutation("POST", path);
        DirectStatements.replace(this.grants, actor, List.of(deny));
        try {
            assertThatThrownBy(() -> this.api().postJson(path, request)).isInstanceOfSatisfying(
                HttpClientErrorException.Forbidden.class,
                exception -> assertFailure(exception, HttpStatus.FORBIDDEN, "FORBIDDEN")
            );
            assertThat(this.api().get("/api/v0/tickets?ticketTypeId=" + typeId)).contains("Matching open");
        } finally {
            DirectStatements.replace(this.grants, actor, List.of());
        }

        UUID denySchema = denyManagementMutation("GET", schemaPath);
        DirectStatements.replace(this.grants, actor, List.of(denySchema));
        try {
            assertThat(this.api().getStatus(ticketSchemaPath)).isEqualTo(403);
            assertThat(this.api().postStatus(path, MediaType.APPLICATION_JSON, request)).isEqualTo(200);
        } finally {
            DirectStatements.replace(this.grants, actor, List.of());
        }
    }

    @Tag("testcase:TICKETS-TC-0035:yXLKKqff")
    @Test
    @DisplayName("Ticket PATCH null removes an optional custom value while preserving the historical schema")
    void shouldRemoveOptionalCustomValueThroughHttpPatch() {
        UUID actor = systemUserId();
        UUID typeId = typeWithFields(
            "api-patch-" + UUID.randomUUID(),
            List.of(field("note", "Note", TicketFieldType.STRING, false))
        );
        UUID ticketId = this.seedTicket(typeId, "Patch me", "OPEN", Map.of("note", "remove me"), actor, null);

        this.api().patchJson("/api/v0/tickets/" + ticketId, "{\"customFields\":{\"note\":null}}");
        String body = this.api().get("/api/v0/tickets/" + ticketId);

        assertThat(body).contains("Patch me").doesNotContain("remove me").contains("template").contains("\"note\"");
    }

    /// Verifies that text of any script is stored whole, stays searchable and is still held to the length of its Field.
    ///
    /// The text is random so that PostgreSQL cannot compress it: an index entry is limited to 2,704 bytes after
    /// compression, and repeated characters would stay below that limit.
    @Tag("testcase:TICKETS-TC-0014:vdzUtm3s")
    @ParameterizedTest(name = "{0}")
    @CsvSource({ "ASCII,a,z", "Vietnamese,Ạ,ỹ", "CJK,一,鿋", "Emoji,😀,🙏" })
    @Tag("requirement:TICKET-FR-0004")
    @Tag("requirement:TICKET-FR-0006")
    @Tag("requirement:AUDIT-FR-0011")
    @DisplayName("[#653] a long text value is saved in full with its history, found by search and limited by its Field")
    void shouldKeepLongTextValues(String script, String first, String last) {
        // Arrange
        int limit = 6540;
        String created = randomText(1, limit, first, last);
        String updated = randomText(2, limit, first, last);
        String key = "longText" + script;
        UUID fieldId = this.fieldService.create(key, Map.of("en", "Long text"), TicketFieldType.STRING).id();
        UUID typeId = typeWithFields(
            "api-long-text-" + UUID.randomUUID(),
            List.of(new TicketFieldSpec(fieldId, null, false, Map.of("maxLength", limit)))
        );
        var json = JsonMapper.builder().build();
        String creation = json.writeValueAsString(
            Map.of("ticketTypeId", typeId, "title", "Long", "status", "OPEN", "customFields", Map.of(key, created))
        );

        // Act
        this.api().postJson("/api/v0/tickets", creation);
        String listPath = "/api/v0/tickets?ticketTypeId=" + typeId;
        String path = "/api/v0/tickets/" + parse(this.api().get(listPath)).path("data").path(0).path("id").asString();
        this.api().patchJson(path, json.writeValueAsString(Map.of("customFields", Map.of(key, updated))));

        // Assert
        String tooLong = json.writeValueAsString(
            Map.of("title", "Rejected", "customFields", Map.of(key, updated + first))
        );
        assertThatThrownBy(() -> this.api().patchJson(path, tooLong)).isInstanceOfSatisfying(
            HttpClientErrorException.BadRequest.class,
            exception -> assertFailure(exception, HttpStatus.BAD_REQUEST, "INVALID_REQUEST")
        );
        JsonNode ticket = parse(this.api().get(path)).path("data").path("ticket");
        assertThat(ticket.path("title").asString()).isEqualTo("Long");
        assertThat(ticket.path("customFields").path(key).asString()).isEqualTo(updated);

        JsonNode events = parse(this.api().get(path + "/history")).path("data");
        assertThat(events).hasSize(2);
        JsonNode change = events.path(0).path("changes").path(0);
        assertThat(change.path("before").asString()).isEqualTo(created);
        assertThat(change.path("after").asString()).isEqualTo(updated);

        this.seedTicket(typeId, "Short", "OPEN", Map.of(key, first), systemUserId(), null);
        String ending = updated.substring(updated.offsetByCodePoints(updated.length(), -20));
        JsonNode found = parse(
            this.api().get(listPath + "&filterBy=contains(object." + key + ", \"" + ending + "\")")
        ).path("data");
        assertThat(found)
            .extracting(item -> item.path("title").asString())
            .containsExactly("Long");
        JsonNode sorted = parse(this.api().get(listPath + "&sortBy=" + key)).path("data");
        assertThat(sorted)
            .extracting(item -> item.path("title").asString())
            .containsExactly("Short", "Long");
    }

    @Tag("testcase:AUDIT-TC-0015:X7E-i0YE")
    @Test
    @Tag("requirement:AUDIT-FR-0011")
    @Tag("requirement:AUDIT-FR-0012")
    @DisplayName("Ticket history lists creation and update events newest first with before and after values")
    void shouldListTicketHistoryNewestFirst() {
        UUID typeId = typeWithFields(
            "api-history-" + UUID.randomUUID(),
            List.of(field("note", "Note", TicketFieldType.STRING, false))
        );
        UUID ticketId = this.seedTicket(typeId, "History me", "OPEN", Map.of("note", "first"), systemUserId(), null);
        this.api().patchJson("/api/v0/tickets/" + ticketId, "{\"title\":\"Renamed\",\"customFields\":{\"note\":null}}");

        JsonNode events = JsonMapper.builder()
            .build()
            .readTree(this.api().get("/api/v0/tickets/" + ticketId + "/history"))
            .path("data");

        assertThat(events).hasSize(2);
        assertThat(events.path(0).path("operation").asString()).isEqualTo("UPDATE");
        assertThat(events.path(1).path("operation").asString()).isEqualTo("CREATE");
        assertThat(events.path(0).path("changes").toString())
            .contains("\"field\":\"title\"", "\"before\":\"History me\"", "\"after\":\"Renamed\"")
            .contains("\"field\":\"customFields.note\"", "\"before\":\"first\"");
    }

    @Tag("testcase:AUDIT-TC-0017:c1pTqvCx")
    @Test
    @Tag("requirement:AUDIT-FR-0012")
    @DisplayName("Ticket history of an unknown Ticket returns the not-found contract")
    void shouldReturnNotFoundForUnknownTicketHistory() {
        UUID missing = UUID.randomUUID();

        assertThatThrownBy(() -> this.api().get("/api/v0/tickets/" + missing + "/history")).isInstanceOfSatisfying(
            HttpClientErrorException.NotFound.class,
            exception -> assertThat(exception.getResponseBodyAsString()).contains("\"code\":\"NOT_FOUND\"")
        );
    }

    @Tag("testcase:TICKETS-TC-0038:Al5j9QUs")
    @Test
    @DisplayName("unknown Ticket returns the controlled not-found error contract")
    void shouldReturnNotFoundForUnknownTicket() {
        UUID missing = UUID.randomUUID();

        assertThatThrownBy(() -> this.api().get("/api/v0/tickets/" + missing)).isInstanceOfSatisfying(
            HttpClientErrorException.NotFound.class,
            exception -> assertThat(exception.getResponseBodyAsString()).contains("\"code\":\"NOT_FOUND\"")
        );
    }

    @Test
    @DisplayName("Ticket create HTTP endpoint accepts custom fields and records the authenticated system actor")
    void shouldCreateTicketThroughHttpApi() {
        UUID typeId = typeWithFields(
            "api-create-" + UUID.randomUUID(),
            List.of(field("severity", "Severity", TicketFieldType.STRING, true))
        );
        String body = """
        {
          "ticketTypeId": "%s",
          "title": "Created over HTTP",
          "status": "OPEN",
          "customFields": {"severity": "HIGH"}
        }
        """.formatted(typeId);

        int status = this.api().postStatus("/api/v0/tickets", MediaType.APPLICATION_JSON, body);
        String listed = this.api().get("/api/v0/tickets?ticketTypeId=" + typeId);

        assertThat(status).isEqualTo(HttpStatus.CREATED.value());
        assertThat(listed).contains("Created over HTTP").contains("\"severity\":\"HIGH\"");
    }

    /**
     * Verifies that the HTTP boundary reports retired Type creation as a business conflict.
     *
     * Given: a retired Type with a valid current Template and a valid Ticket creation request.
     * Expect: HTTP 409 and no Ticket created; the same request succeeds after reactivation.
     */
    @Tag("testcase:TICKETS-TC-0026:AfUPsPqn")
    @Test
    @DisplayName("should return conflict when creating a Ticket for a retired Type")
    void shouldReturnConflictWhenCreatingTicketForRetiredType() {
        // Arrange
        var type = this.ticketTypes.create("api-retired-" + UUID.randomUUID(), "Retired", List.of());
        String path = "/api/v0/ticket-types/" + type.id();
        String body = """
        {"ticketTypeId":"%s","expectedTemplateVersionId":"%s","title":"Lifecycle ticket","status":"OPEN"}
        """.formatted(type.id(), type.currentTemplate().id());
        this.api().patchJson(path, "{\"status\":\"RETIRED\"}");

        // Act
        assertThatThrownBy(() -> this.api().postJson("/api/v0/tickets", body)).isInstanceOfSatisfying(
            HttpClientErrorException.Conflict.class,
            exception -> assertFailure(exception, HttpStatus.CONFLICT, "DOMAIN_CONFLICT")
        );

        // Assert
        assertThat(this.api().get("/api/v0/tickets?ticketTypeId=" + type.id())).doesNotContain("Lifecycle ticket");
        this.api().patchJson(path, "{\"status\":\"ACTIVE\"}");
        assertThat(this.api().postStatus("/api/v0/tickets", MediaType.APPLICATION_JSON, body)).isEqualTo(
            HttpStatus.CREATED.value()
        );
        assertThat(this.api().get("/api/v0/tickets?ticketTypeId=" + type.id())).contains("Lifecycle ticket");
    }

    @Test
    @DisplayName("registry management API creates fields independently and exposes query metadata")
    void shouldRegisterFieldOverHttp() {
        String key = "estimate" + UUID.randomUUID().toString().replace("-", "");
        String body = """
        {"key":"%s","labels":{"en":"Estimate"},"dataType":"NUMBER"}
        """.formatted(key);
        int status = this.api().postStatus("/api/v0/ticket-fields", MediaType.APPLICATION_JSON, body);
        assertThat(status).isEqualTo(HttpStatus.CREATED.value());
        UUID fieldId = this.fieldService
            .list()
            .stream()
            .filter(field -> field.key().equals(key))
            .findFirst()
            .orElseThrow()
            .id();
        String registered = this.api().get("/api/v0/ticket-fields/" + fieldId);
        assertThat(registered).contains(key).contains("NUMBER").contains("sortable");
    }

    @Tag("testcase:TICKETS-TC-0008:SkQUMDnE")
    @Test
    @Tag("requirement:TICKET-FIELD-FR-0007")
    @DisplayName("field label changes keep omitted languages, remove null translations and fail as a whole")
    void shouldPatchFieldLabelsByLanguage() {
        UUID id = this.fieldService
            .create(
                "labels" + UUID.randomUUID().toString().replace("-", ""),
                Map.of("en", "Estimated hours", "vi", "Số giờ", "ja", "見積時間"),
                TicketFieldType.NUMBER
            )
            .id();
        String path = "/api/v0/ticket-fields/" + id;

        this.api().patchJson(path, "{\"labels\":{\"vi\":\"Số giờ ước tính\",\"ja\":null}}");

        String expected = "{\"en\":\"Estimated hours\",\"vi\":\"Số giờ ước tính\"}";
        assertThat(parse(this.api().get(path)).path("data").path("labels")).isEqualTo(parse(expected));
        for (String invalid : List.of(
            "{\"en\":\" \",\"vi\":\"Lost\"}",
            "{\"en\":null}",
            "{\"fr\":\"Heures\"}",
            "{\"vi\":\"First\",\"vi\":\"Second\"}",
            "{\"vi\":\"" + "a".repeat(201) + "\"}"
        )) {
            assertThatThrownBy(() -> this.api().patchJson(path, "{\"labels\":" + invalid + "}"))
                .as(invalid)
                .isInstanceOf(HttpClientErrorException.BadRequest.class);
        }
        assertThat(parse(this.api().get(path)).path("data").path("labels")).isEqualTo(parse(expected));
    }

    @Tag("testcase:TICKETS-TC-0017:Za5xPq9B")
    @Test
    @Tag("requirement:TICKET-FIELD-FR-0008")
    @Tag("requirement:TICKET-FIELD-FR-0009")
    @DisplayName("a Multiple ENUM field stores option keys, returns localized options and reports published keys")
    void shouldStoreMultipleEnumSelectionOverHttp() {
        UUID fieldId = this.fieldService
            .create(
                "components" + UUID.randomUUID().toString().replace("-", ""),
                Map.of("en", "Components"),
                TicketFieldType.ENUM
            )
            .id();
        String key = this.fieldService.get(fieldId).key();
        String typeKey = "multiple-" + UUID.randomUUID();
        String options =
            "[{\"key\":\"api\",\"labels\":{\"en\":\"API\"}},{\"key\":\"web\",\"labels\":{\"en\":\"Web\",\"vi\":\"Trang web\"}}]";
        String fields = """
        [{"fieldId":"%s","required":false,"constraints":{"multiple":true,"options":%s}}]
        """.formatted(fieldId, options);
        this.api().postJson(
            "/api/v0/ticket-types",
            "{\"key\":\"%s\",\"name\":\"Multiple\",\"fields\":%s}".formatted(typeKey, fields)
        );
        UUID typeId = this.ticketTypes
            .list()
            .stream()
            .filter(type -> type.key().equals(typeKey))
            .findFirst()
            .orElseThrow()
            .id();
        String request =
            "{\"ticketTypeId\":\"" +
            typeId +
            "\",\"title\":\"Many\",\"status\":\"OPEN\",\"customFields\":{\"" +
            key +
            "\":%s}}";

        this.api().postJson("/api/v0/tickets", request.formatted("[\"web\",\"api\"]"));

        JsonNode ticket = parse(this.api().get("/api/v0/tickets?ticketTypeId=" + typeId))
            .path("data")
            .path(0);
        assertThat(ticket.path("customFields").path(key)).isEqualTo(parse("[\"api\",\"web\"]"));
        JsonNode constraints = parse(this.api().get("/api/v0/tickets/" + ticket.path("id").asString()))
            .path("data")
            .path("template")
            .path("fields")
            .path(0)
            .path("constraints");
        assertThat(constraints).isEqualTo(parse("{\"multiple\":true,\"options\":" + options + "}"));
        assertThat(
            parse(this.api().get("/api/v0/ticket-fields/" + fieldId))
                .path("data")
                .path("publishedOptions")
        ).isEqualTo(parse(options));
        for (String invalid : List.of("\"api\"", "[\"api\",\"api\"]", "[\"Web\"]")) {
            assertThatThrownBy(() -> this.api().postJson("/api/v0/tickets", request.formatted(invalid)))
                .as(invalid)
                .isInstanceOf(HttpClientErrorException.BadRequest.class);
        }
        this.api().patchJson(
            "/api/v0/tickets/" + ticket.path("id").asString(),
            "{\"customFields\":{\"" + key + "\":[]}}"
        );
        assertThat(
            parse(this.api().get("/api/v0/tickets?ticketTypeId=" + typeId))
                .path("data")
                .path(0)
                .path("customFields")
                .has(key)
        ).isFalse();
    }

    @Tag("testcase:TICKETS-TC-0004:Qv8wHVOO")
    @Test
    @DisplayName("field management reports domain failures and retains archived definitions")
    void shouldExposeFieldLifecycleAndErrorContract() {
        String key = "lifecycle" + UUID.randomUUID().toString().replace("-", "");
        String body = """
        {"key":"%s","labels":{"en":"Field"},"dataType":"NUMBER"}
        """.formatted(key);
        assertThat(this.api().postStatus("/api/v0/ticket-fields", MediaType.APPLICATION_JSON, body)).isEqualTo(
            HttpStatus.CREATED.value()
        );
        assertThat(this.api().postStatus("/api/v0/ticket-fields", MediaType.APPLICATION_JSON, body)).isEqualTo(
            HttpStatus.CONFLICT.value()
        );

        UUID id = this.fieldService
            .list()
            .stream()
            .filter(field -> field.key().equals(key))
            .findFirst()
            .orElseThrow()
            .id();
        String path = "/api/v0/ticket-fields/" + id;
        this.api().patchJson(path, "{\"status\":\"ARCHIVED\"}");
        assertThat(this.api().get(path)).contains("ARCHIVED").contains(key);
        assertThatThrownBy(() -> this.api().patchJson(path, "{\"status\":\"ACTIVE\"}")).isInstanceOf(
            HttpClientErrorException.Conflict.class
        );
        assertThatThrownBy(() -> this.api().get("/api/v0/ticket-fields/" + UUID.randomUUID())).isInstanceOf(
            HttpClientErrorException.NotFound.class
        );
    }

    @Tag("testcase:TICKETS-TC-0023:sgHLLcnV")
    @Test
    @DisplayName(
        "creates Type with an active template in one request and returns historical schema with Ticket details"
    )
    void shouldCreateTypeAndDiscoverTemplateInOneRequest() {
        UUID fieldId = this.fieldService.create("apiAtomic", Map.of("en", "Atomic"), TicketFieldType.STRING).id();
        String key = "atomic-" + UUID.randomUUID();
        String body = """
        {"key":"%s","name":"Atomic","fields":[{"fieldId":"%s","required":true}]}
        """.formatted(key, fieldId);
        assertThat(this.api().postStatus("/api/v0/ticket-types", MediaType.APPLICATION_JSON, body)).isEqualTo(
            HttpStatus.CREATED.value()
        );
        var type = this.ticketTypes
            .list()
            .stream()
            .filter(value -> value.key().equals(key))
            .findFirst()
            .orElseThrow();
        UUID previous = type.currentTemplate().id();
        UUID ticketId = this.seedTicket(
            type.id(),
            "Historical",
            "OPEN",
            Map.of("apiAtomic", "value"),
            systemUserId(),
            previous
        );
        String path = "/api/v0/ticket-types/" + type.id() + "/templates";
        String revision = """
        {"expectedTemplateVersionId":"%s","fields":[]}
        """.formatted(previous);
        assertThat(this.api().postStatus(path, MediaType.APPLICATION_JSON, revision)).isEqualTo(
            HttpStatus.CREATED.value()
        );
        assertThat(this.api().postStatus(path, MediaType.APPLICATION_JSON, revision)).isEqualTo(
            HttpStatus.CONFLICT.value()
        );
        assertThat(this.api().get("/api/v0/tickets/" + ticketId))
            .contains(previous.toString())
            .contains("apiAtomic")
            .contains("SUPERSEDED");
        assertThat(this.api().get(path)).contains("ACTIVE").contains("SUPERSEDED").doesNotContain("DRAFT");
    }

    /**
     * Verifies that appearance is persisted and invalid updates are atomic at the HTTP boundary.
     *
     * Given: a Type created using a red OKLCH color and BUG, followed by a color-only patch.
     * Expect: read and list expose the updated blue OKLCH color and BUG; invalid icon values and numeric colors return
     * HTTP 422 without applying a simultaneous rename; explicit reset persists neutral appearance.
     */
    @Tag("testcase:TICKETS-TC-0027:F7ZfmTaJ")
    @Test
    @DisplayName("should persist and validate Ticket Type appearance through the HTTP API")
    void shouldPersistAppearanceWhenTypeIsCreatedAndUpdated() {
        // Arrange
        String key = "appearance-" + UUID.randomUUID();
        String body = """
        {"key":"%s","name":"Appearance","fields":[],"color":"oklch(0.637 0.237 25.331)","icon":"BUG"}
        """.formatted(key);
        assertThat(this.api().postStatus("/api/v0/ticket-types", MediaType.APPLICATION_JSON, body)).isEqualTo(
            HttpStatus.CREATED.value()
        );
        var type = this.ticketTypes
            .list()
            .stream()
            .filter(value -> value.key().equals(key))
            .findFirst()
            .orElseThrow();
        String path = "/api/v0/ticket-types/" + type.id();

        // Act
        this.api().patchJson(path, "{\"color\":\"oklch(0.623000 0.2140 259.8150)\",\"icon\":null}");

        // Assert
        this.api().patchJson(path, "{\"color\":null}");
        assertThat(this.api().get(path)).contains("\"color\":\"oklch(0.623 0.214 259.815)\"", "\"icon\":\"BUG\"");
        assertThat(this.api().get("/api/v0/ticket-types")).contains(
            key,
            "\"color\":\"oklch(0.623 0.214 259.815)\"",
            "\"icon\":\"BUG\""
        );
        assertThatThrownBy(() ->
            this.api().patchJson(path, "{\"name\":\"Invalid rename\",\"icon\":\"UNKNOWN\"}")
        ).isInstanceOf(HttpClientErrorException.UnprocessableContent.class);
        assertThatThrownBy(() -> this.api().patchJson(path, "{\"name\":\"Invalid rename\",\"color\":0}")).isInstanceOf(
            HttpClientErrorException.UnprocessableContent.class
        );
        assertThatThrownBy(() ->
            this.api().patchJson(path, "{\"name\":\"Invalid rename\",\"color\":\"#ff0000\"}")
        ).isInstanceOf(HttpClientErrorException.UnprocessableContent.class);
        assertThatThrownBy(() -> this.api().patchJson(path, "{\"color\":\"oklch(0.5 0.1 360)\"}")).isInstanceOf(
            HttpClientErrorException.UnprocessableContent.class
        );
        assertThat(this.api().get(path))
            .contains("Appearance", "\"color\":\"oklch(0.623 0.214 259.815)\"", "\"icon\":\"BUG\"")
            .doesNotContain("Invalid rename");
        this.api().patchJson(path, "{\"color\":\"oklch(0.55 0 0)\",\"icon\":\"TICKET\"}");
        assertThat(this.api().get(path)).contains("\"color\":\"oklch(0.55 0 0)\"", "\"icon\":\"TICKET\"");
    }

    /**
     * Verifies that the create boundary supplies a concrete default color.
     *
     * Given: one create request without color and one with an explicit null color.
     * Expect: both persisted Types expose the default color through subsequent reads.
     */
    @Test
    @DisplayName("should persist the default color when create omits color or supplies null")
    void shouldPersistDefaultColorWhenCreateColorIsAbsent() {
        // Arrange
        String omittedKey = "color-omitted-" + UUID.randomUUID();
        String nullKey = "color-null-" + UUID.randomUUID();
        String omitted = """
        {"key":"%s","name":"Default color","fields":[]}
        """.formatted(omittedKey);
        String explicitNull = """
        {"key":"%s","name":"Default color","fields":[],"color":null}
        """.formatted(nullKey);

        // Act
        assertThat(this.api().postStatus("/api/v0/ticket-types", MediaType.APPLICATION_JSON, omitted)).isEqualTo(
            HttpStatus.CREATED.value()
        );
        assertThat(this.api().postStatus("/api/v0/ticket-types", MediaType.APPLICATION_JSON, explicitNull)).isEqualTo(
            HttpStatus.CREATED.value()
        );

        // Assert
        var types = this.ticketTypes
            .list()
            .stream()
            .filter(type -> type.key().equals(omittedKey) || type.key().equals(nullKey))
            .toList();
        assertThat(types)
            .hasSize(2)
            .allSatisfy(type ->
                assertThat(this.api().get("/api/v0/ticket-types/" + type.id())).contains(
                    "\"color\":\"oklch(0.55 0 0)\""
                )
            );
    }

    /**
     * Verifies that a Type with no custom Fields can create a Ticket against its initial Template.
     *
     * Given: a newly created Type with an empty Field set.
     * Expect: version one is active and Ticket creation pins the same Template.
     */
    @Test
    @DisplayName("should create a Ticket when the initial Template is empty")
    void shouldCreateTicketWhenInitialTemplateIsEmpty() {
        // Arrange
        String key = "empty-" + UUID.randomUUID();
        this.api().postJson(
            "/api/v0/ticket-types",
            """
            {"key":"%s","name":"Empty template","fields":[]}
            """.formatted(key)
        );
        var type = this.ticketTypes
            .list()
            .stream()
            .filter(value -> value.key().equals(key))
            .findFirst()
            .orElseThrow();

        // Act
        String body = """
        {"ticketTypeId":"%s","expectedTemplateVersionId":"%s","title":"Empty template ticket","status":"OPEN"}
        """.formatted(type.id(), type.currentTemplate().id());
        int status = this.api().postStatus("/api/v0/tickets", MediaType.APPLICATION_JSON, body);

        // Assert
        assertThat(status).isEqualTo(HttpStatus.CREATED.value());
        assertThat(type.currentTemplate().version()).isEqualTo(1L);
        assertThat(type.currentTemplate().fields()).isEmpty();
        JsonNode listed = parse(this.api().get("/api/v0/tickets?ticketTypeId=" + type.id())).path("data");
        assertThat(listed.size()).isEqualTo(1);
        assertThat(listed.get(0).path("templateVersionId").asString()).isEqualTo(
            type.currentTemplate().id().toString()
        );
    }

    /**
     * Verifies duplicate Type creation fails without replacing the existing Type or allocating another schema.
     *
     * Given: an active Type with an existing key and initial Template.
     * Expect: HTTP 409 DOMAIN_CONFLICT and unchanged Type and schema count.
     */
    @Tag("testcase:TICKETS-TC-0024:iEqDiSbt")
    @Test
    @DisplayName("should reject creation when a Ticket Type key already exists")
    void shouldRejectCreationWhenTicketTypeKeyAlreadyExists() {
        // Arrange
        String key = "duplicate-" + UUID.randomUUID();
        var original = this.ticketTypes.create(key, "Original", List.of());
        long schemaCount = schemaCount();
        String body = """
        {"key":"%s","name":"Duplicate","fields":[]}
        """.formatted(key);

        // Act + Assert
        assertThatThrownBy(() -> this.api().postJson("/api/v0/ticket-types", body)).isInstanceOfSatisfying(
            HttpClientErrorException.Conflict.class,
            exception -> assertFailure(exception, HttpStatus.CONFLICT, "DOMAIN_CONFLICT")
        );
        assertThat(this.ticketTypes.get(original.id())).isEqualTo(original);
        assertThat(schemaCount()).isEqualTo(schemaCount);
    }

    /**
     * Verifies blank names are rejected at the creation boundary without allocating a Type or schema.
     *
     * Given: a unique key, whitespace-only name and empty initial Field set.
     * Expect: HTTP 422 VALIDATION_ERROR identifying name; no resource is created.
     */
    @Tag("testcase:TICKETS-TC-0024:iEqDiSbt")
    @Test
    @DisplayName("should reject Type creation when its name is blank")
    void shouldRejectTypeCreationWhenNameIsBlank() {
        // Arrange
        String key = "blank-" + UUID.randomUUID();
        long schemaCount = schemaCount();
        String body = """
        {"key":"%s","name":" ","fields":[]}
        """.formatted(key);

        // Act + Assert
        assertThatThrownBy(() -> this.api().postJson("/api/v0/ticket-types", body)).isInstanceOfSatisfying(
            HttpClientErrorException.UnprocessableContent.class,
            exception -> {
                assertFailure(exception, HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_ERROR");
                assertThat(
                    parse(exception.getResponseBodyAsString()).path("error").path("formErrors").has("name")
                ).isTrue();
            }
        );
        assertNoCreatedType(key, schemaCount);
    }

    /**
     * Verifies an unknown initial Field fails atomically at the HTTP boundary.
     *
     * Given: a unique Type key and a nonexistent Field id.
     * Expect: HTTP 404 DOMAIN_NOT_FOUND and no new Type or schema.
     */
    @Tag("testcase:TICKETS-TC-0023:sgHLLcnV")
    @Test
    @DisplayName("should roll back Type creation when an initial Field is unknown")
    void shouldRollbackTypeCreationWhenInitialFieldIsUnknown() {
        // Arrange
        String key = "unknown-field-" + UUID.randomUUID();
        long schemaCount = schemaCount();
        String body = """
        {"key":"%s","name":"Unknown field","fields":[{"fieldId":"%s","required":false}]}
        """.formatted(key, UUID.randomUUID());

        // Act + Assert
        assertThatThrownBy(() -> this.api().postJson("/api/v0/ticket-types", body)).isInstanceOfSatisfying(
            HttpClientErrorException.NotFound.class,
            exception -> assertFailure(exception, HttpStatus.NOT_FOUND, "DOMAIN_NOT_FOUND")
        );
        assertNoCreatedType(key, schemaCount);
    }

    /**
     * Verifies an archived Field cannot be attached during initial Type creation.
     *
     * Given: an existing archived Field and a unique Type key.
     * Expect: HTTP 409 DOMAIN_CONFLICT and no new Type or schema.
     */
    @Tag("testcase:TICKETS-TC-0004:Qv8wHVOO")
    @Test
    @DisplayName("should roll back Type creation when an initial Field is archived")
    void shouldRollbackTypeCreationWhenInitialFieldIsArchived() {
        // Arrange
        UUID fieldId = this.fieldService
            .create("archivedInitial", Map.of("en", "Archived initial"), TicketFieldType.STRING)
            .id();
        this.fieldService.update(fieldId, null, TicketFieldStatus.ARCHIVED);
        String key = "archived-field-" + UUID.randomUUID();
        long schemaCount = schemaCount();
        String body = """
        {"key":"%s","name":"Archived field","fields":[{"fieldId":"%s","required":false}]}
        """.formatted(key, fieldId);

        // Act + Assert
        assertThatThrownBy(() -> this.api().postJson("/api/v0/ticket-types", body)).isInstanceOfSatisfying(
            HttpClientErrorException.Conflict.class,
            exception -> assertFailure(exception, HttpStatus.CONFLICT, "DOMAIN_CONFLICT")
        );
        assertNoCreatedType(key, schemaCount);
    }

    /**
     * Verifies the production request authorization chain denies Type management mutations.
     *
     * Given: an authenticated System User with matching explicit POST and PATCH denies, an active Type and a retired Type.
     * Expect: all four management mutations return HTTP 403 FORBIDDEN; no Type, Template or metadata changes.
     */
    @Tag("testcase:TICKETS-TC-0028:Ytzj1kG4")
    @Test
    @DisplayName("should preserve Ticket Types when management requests are denied")
    void shouldPreserveTicketTypesWhenManagementRequestsAreDenied() {
        // Arrange
        var active = this.ticketTypes.create("denied-active", "Active", List.of());
        var retiredType = this.ticketTypes.create("denied-retired", "Retired", List.of());
        var retired = this.ticketTypes.update(retiredType.id(), "Retired", TicketTypeStatus.RETIRED);
        String key = "denied-create-" + UUID.randomUUID();
        long schemaCount = schemaCount();
        UUID actor = systemUserId();
        UUID denyCreate = denyManagementMutation("POST", "/api/v0/ticket-types");
        UUID denyUpdate = denyManagementMutation("PATCH", "/api/v0/ticket-types/.*");
        DirectStatements.replace(this.grants, actor, List.of(denyCreate, denyUpdate));

        try {
            // Act + Assert
            assertThatThrownBy(() ->
                this.api().postJson(
                    "/api/v0/ticket-types",
                    """
                    {"key":"%s","name":"Denied","fields":[]}
                    """.formatted(key)
                )
            ).isInstanceOfSatisfying(HttpClientErrorException.Forbidden.class, exception ->
                assertFailure(exception, HttpStatus.FORBIDDEN, "FORBIDDEN")
            );
            String activePath = "/api/v0/ticket-types/" + active.id();
            assertDeniedManagementPatch(activePath, "{\"name\":\"Denied rename\"}");
            assertDeniedManagementPatch(activePath, "{\"status\":\"RETIRED\"}");
            assertDeniedManagementPatch("/api/v0/ticket-types/" + retired.id(), "{\"status\":\"ACTIVE\"}");
            assertThat(this.ticketTypes.get(active.id())).isEqualTo(active);
            assertThat(this.ticketTypes.get(retired.id())).isEqualTo(retired);
            assertNoCreatedType(key, schemaCount);
        } finally {
            DirectStatements.replace(this.grants, actor, List.of());
        }
    }

    /**
     * Verifies that a request-level deny scoped to one Type prevents Template activation.
     *
     * Given: two Types and an authenticated actor with an explicit POST deny for only one Type.
     * Expect: the denied activation returns HTTP 403 and leaves every original version unchanged;
     * the actor can still activate a version for the other Type.
     */
    @Tag("testcase:TICKETS-TC-0032:KvSEJLBL")
    @Test
    @DisplayName("should preserve Template history when activation is denied for the selected Type")
    void shouldPreserveTemplateHistoryWhenActivationIsDenied() {
        var denied = this.ticketTypes.create("denied-template-" + UUID.randomUUID(), "Denied", List.of());
        var allowed = this.ticketTypes.create("allowed-template-" + UUID.randomUUID(), "Allowed", List.of());
        var originalHistory = this.ticketTypes.listTemplates(denied.id());
        UUID actor = systemUserId();
        String deniedPath = "/api/v0/ticket-types/" + denied.id() + "/templates";
        String allowedPath = "/api/v0/ticket-types/" + allowed.id() + "/templates";
        UUID denyActivation = denyManagementMutation("POST", deniedPath);
        DirectStatements.replace(this.grants, actor, List.of(denyActivation));

        try {
            String deniedRevision = """
            {"expectedTemplateVersionId":"%s","fields":[]}
            """.formatted(denied.currentTemplate().id());
            assertThatThrownBy(() -> this.api().postJson(deniedPath, deniedRevision)).isInstanceOfSatisfying(
                HttpClientErrorException.Forbidden.class,
                exception -> assertFailure(exception, HttpStatus.FORBIDDEN, "FORBIDDEN")
            );
            assertThat(this.ticketTypes.get(denied.id())).isEqualTo(denied);
            assertThat(this.ticketTypes.listTemplates(denied.id())).isEqualTo(originalHistory);

            String allowedRevision = """
            {"expectedTemplateVersionId":"%s","fields":[]}
            """.formatted(allowed.currentTemplate().id());
            assertThat(this.api().postStatus(allowedPath, MediaType.APPLICATION_JSON, allowedRevision)).isEqualTo(
                HttpStatus.CREATED.value()
            );
            assertThat(this.ticketTypes.get(allowed.id()).currentTemplate().version()).isEqualTo(2L);
            assertThat(this.ticketTypes.listTemplates(denied.id())).isEqualTo(originalHistory);
        } finally {
            DirectStatements.replace(this.grants, actor, List.of());
        }
    }

    /**
     * Verifies that denied Field management requests cannot change the registry.
     *
     * Given: an authenticated System User with explicit POST and PATCH denies and an active numeric Field.
     * Expect: registration, rename and archive return HTTP 403 FORBIDDEN with no persisted changes.
     */
    @Tag("testcase:TICKETS-TC-0006:ZdHcaH9D")
    @Test
    @DisplayName("should preserve Ticket Fields when management requests are denied")
    void shouldPreserveTicketFieldsWhenManagementRequestsAreDenied() {
        // Arrange
        var field = this.fieldService.create("deniedField", Map.of("en", "Original"), TicketFieldType.NUMBER);
        String key = "denied_" + UUID.randomUUID().toString().replace("-", "");
        UUID actor = systemUserId();
        UUID denyCreate = denyManagementMutation("POST", "/api/v0/ticket-fields");
        UUID denyUpdate = denyManagementMutation("PATCH", "/api/v0/ticket-fields/.*");
        DirectStatements.replace(this.grants, actor, List.of(denyCreate, denyUpdate));

        try {
            // Act + Assert
            assertThatThrownBy(() ->
                this.api().postJson(
                    "/api/v0/ticket-fields",
                    """
                    {"key":"%s","labels":{"en":"Denied"},"dataType":"NUMBER"}
                    """.formatted(key)
                )
            ).isInstanceOfSatisfying(HttpClientErrorException.Forbidden.class, exception ->
                assertFailure(exception, HttpStatus.FORBIDDEN, "FORBIDDEN")
            );
            String path = "/api/v0/ticket-fields/" + field.id();
            assertDeniedManagementPatch(path, "{\"labels\":{\"en\":\"Denied rename\"}}");
            assertDeniedManagementPatch(path, "{\"status\":\"ARCHIVED\"}");
            assertThat(this.fieldService.get(field.id())).isEqualTo(field);
            assertThat(this.fieldService.list()).noneMatch(value -> value.key().equals(key));
        } finally {
            DirectStatements.replace(this.grants, actor, List.of());
        }
    }

    private void assertDeniedManagementPatch(String path, String body) {
        assertThatThrownBy(() -> this.api().patchJson(path, body)).isInstanceOfSatisfying(
            HttpClientErrorException.Forbidden.class,
            exception -> assertFailure(exception, HttpStatus.FORBIDDEN, "FORBIDDEN")
        );
    }

    private UUID denyManagementMutation(String method, String path) {
        return this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    "deny-management-" + UUID.randomUUID(),
                    null,
                    "deny",
                    "request",
                    new StatementTarget(new StatementApiTarget(method, path)),
                    "return true;"
                )
            );
    }

    private void assertNoCreatedType(String key, long schemaCount) {
        assertThat(this.ticketTypes.list()).noneMatch(type -> type.key().equals(key));
        assertThat(schemaCount()).isEqualTo(schemaCount);
    }

    private long schemaCount() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select count(*) from eav_schema_definitions", Long.class)
        );
    }

    private static void assertFailure(HttpClientErrorException exception, HttpStatus status, String code) {
        JsonNode response = parse(exception.getResponseBodyAsString());
        assertThat(exception.getStatusCode()).isEqualTo(status);
        assertThat(response.path("success").asBoolean()).isFalse();
        assertThat(response.path("statusCode").asInt()).isEqualTo(status.value());
        assertThat(response.path("error").path("code").asString()).isEqualTo(code);
        assertThat(response.path("data").isNull()).isTrue();
    }

    /// Returns words of random characters between two characters, one code point per user-perceived character.
    private static String randomText(long seed, int length, String first, String last) {
        var random = new Random(seed);
        var text = new StringBuilder();
        for (int index = 0; index < length; index++) {
            text.appendCodePoint(
                index % 8 == 7 && index < length - 1
                    ? ' '
                    : random.nextInt(first.codePointAt(0), last.codePointAt(0) + 1)
            );
        }
        return text.toString();
    }

    private static JsonNode parse(String body) {
        return JsonMapper.builder().build().readTree(body);
    }

    private TicketFieldSpec field(String key, String label, TicketFieldType type, boolean required) {
        return new TicketFieldSpec(
            this.fieldService.create(key, Map.of("en", label), type).id(),
            null,
            required,
            Map.of()
        );
    }

    private UUID typeWithFields(String key, List<TicketFieldSpec> fields) {
        return this.ticketTypes.create(key, key, fields).id();
    }

    private UUID systemUserId() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("SELECT id FROM users WHERE username = 'system'", UUID.class)
        );
    }

    private UUID seedTicket(
        UUID typeId,
        String title,
        String status,
        Map<String, ?> customFields,
        UUID actor,
        @Nullable UUID expectedTemplateVersionId
    ) {
        return AuditContexts.call(
            AuditContext.system("test", AuditExecutor.test("web-test"), AuditCause.job("seed-ticket")),
            () -> this.tickets.create(typeId, title, status, customFields, actor, expectedTemplateVersionId)
        );
    }
}
