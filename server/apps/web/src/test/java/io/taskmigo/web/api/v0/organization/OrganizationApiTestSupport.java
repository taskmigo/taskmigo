package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DefaultOrganizationAccess;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Creates and reads Organizations and their work through the public HTTP API.
abstract class OrganizationApiTestSupport extends ApiIntegrationTestSupport {

    static final String API = "/api/v0";
    static final String DEFAULT_ID = "00000000-0000-5000-8000-000000000001";

    static final JsonMapper JSON = JsonMapper.builder().build();

    /// The first administrator of every Organization.
    UUID administrator = new UUID(0, 0);

    final JdbcTemplate jdbc;
    private final SubjectGrantAssignmentService grants;
    private final AccessScopeProvisioningService access;

    OrganizationApiTestSupport(
        JdbcTemplate jdbc,
        SubjectGrantAssignmentService grants,
        AccessScopeProvisioningService access
    ) {
        this.jdbc = jdbc;
        this.grants = grants;
        this.access = access;
    }

    /// The system User of the fixture has every access everywhere. Organizations need another administrator.
    @BeforeEach
    void setUpDefaultOrganization() {
        this.administrator = DefaultOrganizationAccess.setUp(this.access, this.api());
    }

    /// Creates an Organization, as a root when there is no parent.
    final String organization(String key, @Nullable String parentId) {
        return id(this.create(key, "Name of " + key, parentId));
    }

    final ResponseEntity<String> create(String key, String name, @Nullable String parentId) {
        String parent = parentId == null ? "null" : "\"" + parentId + "\"";
        return this.post(
            "/organizations",
            """
            {"key":"%s","name":"%s","parentId":%s,"administratorIds":["%s"]}
            """.formatted(key, name, parent, this.administrator)
        );
    }

    final ResponseEntity<String> move(String id, @Nullable String parentId) {
        String parent = parentId == null ? "null" : "\"" + parentId + "\"";
        return this.send(HttpMethod.PUT, "/organizations/" + id + "/parent", "{\"parentId\":" + parent + "}");
    }

    final ResponseEntity<String> rename(String id, String name) {
        return this.patch("/organizations/" + id, "{\"name\":\"" + name + "\"}");
    }

    final ResponseEntity<String> archive(String id) {
        return this.post("/organizations/" + id + "/archive", null);
    }

    final ResponseEntity<String> restore(String id) {
        return this.post("/organizations/" + id + "/restore", null);
    }

    /// Creates a Field, a Type that uses it and one Ticket with a comment and a deleted comment, all with the same keys in every Organization.
    final Work work(@Nullable String organization, String dataType, String value, String title) {
        String field = id(
            this.post(
                in("/ticket-fields", organization),
                """
                {"key":"score","labels":{"en":"Score"},"dataType":"%s"}
                """.formatted(dataType)
            )
        );
        String type = id(this.createType(organization, "task", field));
        String ticket = id(this.createTicket(organization, type, title, "{\"score\":" + value + "}"));
        String discussion = id(
            this.post(
                in("/tickets/" + ticket + "/discussions", organization),
                "{\"title\":\"Topic\",\"description\":\"Text\"}"
            )
        );
        String template = data(this.get(in("/ticket-types/" + type, organization)))
            .path("currentTemplate")
            .path("id")
            .asString();
        String comments = "/tickets/" + ticket + "/discussions/" + discussion + "/comments";
        String comment = id(this.post(in(comments, organization), "{\"body\":\"Kept comment\"}"));
        String deleted = id(this.post(in(comments, organization), "{\"body\":\"Deleted comment\"}"));
        assertThat(
            status(this.send(HttpMethod.DELETE, in("/ticket-comments/" + deleted, organization), null))
        ).isEqualTo(200);
        return new Work(organization, field, type, template, ticket, discussion, comment, deleted);
    }

    final ResponseEntity<String> createType(@Nullable String organization, String key, String field) {
        return this.post(
            in("/ticket-types", organization),
            """
            {"key":"%s","name":"Task","fields":[{"fieldId":"%s","required":false}]}
            """.formatted(key, field)
        );
    }

    final ResponseEntity<String> createTicket(
        @Nullable String organization,
        String type,
        String title,
        String customFields
    ) {
        return this.post(
            in("/tickets", organization),
            """
            {"ticketTypeId":"%s","title":"%s","status":"OPEN","customFields":%s}
            """.formatted(type, title, customFields)
        );
    }

    /// Selects an Organization the way a client does, or none.
    static String in(String path, @Nullable String organization) {
        if (organization == null) {
            return path;
        }
        return path + (path.contains("?") ? "&" : "?") + "organizationId=" + organization;
    }

    final ResponseEntity<String> get(String path) {
        return this.send(HttpMethod.GET, path, null);
    }

    final ResponseEntity<String> post(String path, @Nullable String json) {
        return this.send(HttpMethod.POST, path, json);
    }

    final ResponseEntity<String> patch(String path, String json) {
        return this.send(HttpMethod.PATCH, path, json);
    }

    final ResponseEntity<String> send(HttpMethod method, String path, @Nullable String json) {
        return this.api().send(method, API + path, Map.of(), json);
    }

    /// Adds a Statement for every access scope to those that the system User already has directly.
    final void grant(String effect, String scope, String method, String path, String policy) {
        this.grant(statement(effect, scope, method, path, policy).everywhere());
    }

    final void grant(CreateStatementRequest statement) {
        UUID id = this.api().statements().create(statement);
        List<@Nullable UUID> direct = this.jdbc.queryForList(
            "select statement_id from subject_statement_bindings where subject_id = ?",
            UUID.class,
            this.systemUserId()
        );
        DirectStatements.replace(
            this.grants,
            this.systemUserId(),
            Stream.concat(direct.stream(), Stream.of(id)).map(Objects::requireNonNull).toList()
        );
    }

    static CreateStatementRequest statement(String effect, String scope, String method, String path, String policy) {
        return new CreateStatementRequest(
            effect + "-" + UUID.randomUUID(),
            null,
            effect,
            scope,
            new StatementTarget(new StatementApiTarget(method, API + path)),
            policy
        );
    }

    final UUID systemUserId() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );
    }

    /// Counts what an Organization owns, so that a refused change can be proven to store nothing.
    final Map<String, @Nullable Object> stored() {
        return this.jdbc.queryForMap(
            """
            select (select count(*) from tickets) as tickets,
                   (select count(*) from ticket_discussions) as discussions,
                   (select count(*) from ticket_comments) as comments,
                   (select count(*) from ticket_comment_revisions) as revisions,
                   (select count(*) from ticket_comment_events) as comment_events,
                   (select count(*) from ticket_types) as types,
                   (select count(*) from eav_schema_versions) as templates,
                   (select count(*) from ticket_field_registry) as fields,
                   (select count(*) from audit_logs) as events
            """
        );
    }

    static int status(ResponseEntity<String> response) {
        return response.getStatusCode().value();
    }

    static String id(ResponseEntity<String> created) {
        assertThat(status(created)).as(created.getBody()).isEqualTo(201);
        return data(created).path("id").asString();
    }

    static JsonNode data(ResponseEntity<String> response) {
        return body(response).path("data");
    }

    static JsonNode body(ResponseEntity<String> response) {
        return JSON.readTree(Objects.requireNonNull(response.getBody()));
    }

    static int total(ResponseEntity<String> response) {
        return body(response).path("meta").path("pagination").path("offset").path("totalItems").asInt();
    }

    /// Names one of everything that an Organization owns.
    record Work(
        @Nullable String organization,
        String field,
        String type,
        String template,
        String ticket,
        String discussion,
        String comment,
        String deletedComment
    ) {}
}
