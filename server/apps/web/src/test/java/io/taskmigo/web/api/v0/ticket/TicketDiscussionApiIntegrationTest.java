package io.taskmigo.web.api.v0.ticket;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Tag("feature/audit")
@Tag("feature/people")
@Tag("feature/tickets")
class TicketDiscussionApiIntegrationTest extends ApiIntegrationTestSupport {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final TicketTypeService ticketTypes;
    private final TicketService tickets;
    private final SubjectGrantAssignmentService grants;
    private final JdbcTemplate jdbc;

    TicketDiscussionApiIntegrationTest(
        TicketTypeService ticketTypes,
        TicketService tickets,
        SubjectGrantAssignmentService grants,
        JdbcTemplate jdbc
    ) {
        this.ticketTypes = ticketTypes;
        this.tickets = tickets;
        this.grants = grants;
        this.jdbc = jdbc;
    }

    /**
     * Verifies that people can discuss a Ticket without changing the Ticket.
     *
     * Given: a Ticket with an older and a newer discussion, and two comments added to the older one.
     * Expect: discussions are listed newest first whatever their activity, the older one counts two comments, its comments are listed newest first and
     * page by page with the name of their author, and the Ticket keeps its values and its history.
     */
    @Tag("testcase:TICKETS-TC-0042:T7h2Ek43")
    @Test
    @Tag("requirement:TICKET-FR-0008")
    @Tag("requirement:TICKET-FR-0009")
    @Tag("requirement:TICKET-AC-0008")
    @DisplayName("lists discussions and comments newest first")
    void shouldListDiscussionsAndCommentsWhenPeopleDiscussTicket() {
        // Arrange
        UUID ticket = this.ticket("Discussed");
        String ticketBefore = data(this.send(HttpMethod.GET, ticketPath(ticket), null)).toString();
        UUID older = this.discussion(ticket, "Older");
        UUID newer = this.discussion(ticket, "Newer");
        String comments = discussionsPath(ticket) + "/" + older + "/comments";

        // Act
        ResponseEntity<String> created = this.send(HttpMethod.POST, comments, "{\"body\":\"First **comment**\"}");
        this.send(HttpMethod.POST, comments, "{\"body\":\"Second comment\"}");

        // Assert
        assertThat(created.getStatusCode().value()).as(created.getBody()).isEqualTo(201);
        JsonNode listed = data(this.send(HttpMethod.GET, discussionsPath(ticket), null));
        assertThat(listed.findValuesAsString("title")).containsExactly("Newer", "Older");
        assertThat(listed.path(1).path("id").asString()).isEqualTo(older.toString());
        assertThat(listed.path(1).path("commentCount").asInt()).isEqualTo(2);
        assertThat(listed.path(1).path("author").path("displayName").asString()).isEqualTo(this.systemUserName());
        assertThat(listed.path(1).has("description")).isFalse();
        assertThat(listed.path(0).path("id").asString()).isEqualTo(newer.toString());

        JsonNode read = data(this.send(HttpMethod.GET, discussionsPath(ticket) + "/" + older, null));
        assertThat(read.path("description").asString()).isEqualTo("About Older");
        assertThat(read.path("commentCount").asInt()).isEqualTo(2);

        JsonNode firstPage = JSON.readTree(this.api().get(comments + "?page=1&pageSize=1"));
        assertThat(firstPage.path("data").findValuesAsString("body")).containsExactly("Second comment");
        assertThat(firstPage.path("meta").path("pagination").toString()).contains("\"totalItems\":2");
        assertThat(
            data(this.send(HttpMethod.GET, comments + "?page=2&pageSize=1", null)).findValuesAsString("body")
        ).containsExactly("First **comment**");

        assertThat(data(this.send(HttpMethod.GET, ticketPath(ticket), null)).toString()).isEqualTo(ticketBefore);
        assertThat(data(this.send(HttpMethod.GET, ticketPath(ticket) + "/history", null))).hasSize(1);
    }

    /**
     * Verifies that discussions and comments are attributed to the caller and audited.
     *
     * Given: a discussion and a comment added over HTTP by the System User.
     * Expect: one CREATE event for each with the System User as actor.
     */
    @Tag("testcase:AUDIT-TC-0020:nKbjJ1vB")
    @Test
    @Tag("requirement:TICKET-FR-0011")
    @DisplayName("audits who started a discussion and who commented")
    void shouldRecordActorWhenDiscussionAndCommentAreAdded() {
        // Arrange
        UUID ticket = this.ticket("Audited");

        // Act
        UUID discussion = this.discussion(ticket, "Topic");
        UUID comment = id(
            this.send(HttpMethod.POST, discussionsPath(ticket) + "/" + discussion + "/comments", "{\"body\":\"Text\"}")
        );

        // Assert
        assertThat(this.auditedCreations("ticket_discussion", discussion)).isEqualTo(1);
        assertThat(this.auditedCreations("ticket_comment", comment)).isEqualTo(1);
    }

    /**
     * Verifies that comments sent at the same time are all kept and counted.
     *
     * Given: a discussion and eight comments sent in parallel.
     * Expect: every request succeeds, eight comments with different times are listed and the discussion counts eight.
     */
    @Tag("testcase:TICKETS-TC-0043:Zo_6rBDl")
    @Test
    @Tag("requirement:TICKET-FR-0009")
    @DisplayName("keeps every comment sent at the same time")
    void shouldCountEveryCommentWhenSentInParallel() throws Exception {
        // Arrange
        UUID ticket = this.ticket("Busy");
        String discussion = discussionsPath(ticket) + "/" + this.discussion(ticket, "Topic");
        this.api();

        // Act
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<ResponseEntity<String>>> attempts = List.of(1, 2, 3, 4, 5, 6, 7, 8)
                .stream()
                .map(number ->
                    executor.submit(() ->
                        this.send(HttpMethod.POST, discussion + "/comments", "{\"body\":\"Comment " + number + "\"}")
                    )
                )
                .toList();
            for (Future<ResponseEntity<String>> attempt : attempts) {
                assertThat(attempt.get().getStatusCode().value()).isEqualTo(201);
            }
        }

        // Assert
        JsonNode comments = data(this.send(HttpMethod.GET, discussion + "/comments", null));
        assertThat(comments.findValuesAsString("createdAt").stream().map(Instant::parse).toList())
            .hasSize(8)
            .doesNotHaveDuplicates()
            .isSortedAccordingTo(Comparator.reverseOrder());
        assertThat(
            data(this.send(HttpMethod.GET, discussion, null))
                .path("commentCount")
                .asInt()
        ).isEqualTo(8);
    }

    /**
     * Verifies the error contract for texts that are missing or too long.
     *
     * Given: a discussion without a description, a blank comment and a comment of 10,001 characters.
     * Expect: 422 VALIDATION_ERROR naming the field for the first two, 400 for the last, and nothing is stored.
     */
    @Test
    @Tag("requirement:TICKET-FR-0008")
    @Tag("requirement:TICKET-FR-0009")
    @DisplayName("rejects blank and too long texts without storing them")
    void shouldRejectTextsWhenBlankOrTooLong() {
        // Arrange
        UUID ticket = this.ticket("Validated");
        String comments = discussionsPath(ticket) + "/" + this.discussion(ticket, "Topic") + "/comments";

        // Act
        ResponseEntity<String> noDescription = this.send(
            HttpMethod.POST,
            discussionsPath(ticket),
            "{\"title\":\"Only a title\"}"
        );
        ResponseEntity<String> blank = this.send(HttpMethod.POST, comments, "{\"body\":\" \"}");
        ResponseEntity<String> tooLong = this.send(
            HttpMethod.POST,
            comments,
            "{\"body\":\"" + "a".repeat(10_001) + "\"}"
        );

        // Assert
        assertThat(noDescription.getStatusCode().value()).isEqualTo(422);
        assertThat(error(noDescription).path("formErrors").has("description")).isTrue();
        assertThat(blank.getStatusCode().value()).isEqualTo(422);
        assertThat(error(blank).path("code").asString()).isEqualTo("VALIDATION_ERROR");
        assertThat(error(blank).path("formErrors").has("body")).isTrue();
        assertThat(tooLong.getStatusCode().value()).isEqualTo(400);
        assertThat(data(this.send(HttpMethod.GET, discussionsPath(ticket), null))).hasSize(1);
        assertThat(data(this.send(HttpMethod.GET, comments, null))).isEmpty();
    }

    /**
     * Verifies that a discussion is reachable only through its own Ticket.
     *
     * Given: a discussion of one Ticket, a second Ticket, and identities that do not exist.
     * Expect: every other combination answers 404, for reading and for adding a comment.
     */
    @Tag("testcase:TICKETS-TC-0049:ZPCE067f")
    @Test
    @Tag("requirement:TICKET-FR-0010")
    @DisplayName("answers not found for a discussion of another Ticket and for unknown ones")
    void shouldReturnNotFoundWhenDiscussionDoesNotBelongToTicket() {
        // Arrange
        UUID ticket = this.ticket("Owner");
        UUID other = this.ticket("Other");
        UUID discussion = this.discussion(ticket, "Topic");

        // Act + Assert
        assertThat(this.status(HttpMethod.GET, discussionsPath(UUID.randomUUID()), null)).isEqualTo(404);
        assertThat(this.status(HttpMethod.GET, discussionsPath(ticket) + "/" + UUID.randomUUID(), null)).isEqualTo(404);
        assertThat(this.status(HttpMethod.GET, discussionsPath(other) + "/" + discussion, null)).isEqualTo(404);
        assertThat(
            this.status(
                HttpMethod.POST,
                discussionsPath(other) + "/" + discussion + "/comments",
                "{\"body\":\"Misplaced\"}"
            )
        ).isEqualTo(404);
        assertThat(this.count("ticket_comments")).isZero();
    }

    /**
     * Verifies that whoever may not read a Ticket cannot read or join its discussions either.
     *
     * Given: a Ticket with a discussion, an Object Deny that hides this Ticket from `GET /tickets/{id}`, and then a
     * Request Deny for the same route.
     * Expect: the discussion routes answer 404 under the Object Deny and 403 under the Request Deny; nothing is added.
     */
    @Tag("testcase:TICKETS-TC-0048:gUJdEgcO")
    @Test
    @Tag("requirement:TICKET-FR-0010")
    @Tag("requirement:TICKET-AC-0009")
    @DisplayName("hides discussions from people who may not view the Ticket")
    void shouldHideDiscussionsWhenTicketIsNotReadable() {
        // Arrange
        UUID ticket = this.ticket("Hidden");
        String discussion = discussionsPath(ticket) + "/" + this.discussion(ticket, "Topic");
        String comment = "{\"body\":\"Not allowed\"}";
        String topic = "{\"title\":\"Not allowed\",\"description\":\"Not allowed\"}";
        String ticketRead = "/api/v0/tickets/[^/]+";

        // Act + Assert
        this.deny("object", "GET", ticketRead, "object.title == \"Hidden\"");
        assertThat(this.status(HttpMethod.GET, discussionsPath(ticket), null)).isEqualTo(404);
        assertThat(this.status(HttpMethod.GET, discussion, null)).isEqualTo(404);
        assertThat(this.status(HttpMethod.GET, discussion + "/comments", null)).isEqualTo(404);
        assertThat(this.status(HttpMethod.POST, discussion + "/comments", comment)).isEqualTo(404);
        assertThat(this.status(HttpMethod.POST, discussionsPath(ticket), topic)).isEqualTo(404);

        this.deny("request", "GET", ticketRead, "return true;");
        assertThat(this.status(HttpMethod.GET, discussion, null)).isEqualTo(403);
        assertThat(this.status(HttpMethod.POST, discussion + "/comments", comment)).isEqualTo(403);
        assertThat(this.status(HttpMethod.POST, discussionsPath(ticket), topic)).isEqualTo(403);
        assertThat(this.count("ticket_discussions")).isEqualTo(1);
        assertThat(this.count("ticket_comments")).isZero();
    }

    /**
     * Verifies that adding to discussions can be denied without denying to read them.
     *
     * Given: a readable Ticket with a discussion and a Request Deny for POST on its discussion routes.
     * Expect: starting a discussion and commenting answer 403 and store nothing; reading still works.
     */
    @Tag("testcase:TICKETS-TC-0050:Lh9ei_Om")
    @Test
    @Tag("requirement:TICKET-FR-0010")
    @DisplayName("lets people read discussions they may not add to")
    void shouldKeepDiscussionsReadableWhenAddingIsDenied() {
        // Arrange
        UUID ticket = this.ticket("Read only");
        String discussion = discussionsPath(ticket) + "/" + this.discussion(ticket, "Topic");
        this.deny("request", "POST", "/api/v0/tickets/[^/]+/discussions.*", "return true;");

        // Act + Assert
        assertThat(
            this.status(HttpMethod.POST, discussionsPath(ticket), "{\"title\":\"Denied\",\"description\":\"Denied\"}")
        ).isEqualTo(403);
        assertThat(this.status(HttpMethod.POST, discussion + "/comments", "{\"body\":\"Denied\"}")).isEqualTo(403);
        assertThat(this.status(HttpMethod.GET, discussion, null)).isEqualTo(200);
        assertThat(this.count("ticket_discussions")).isEqualTo(1);
        assertThat(this.count("ticket_comments")).isZero();
    }

    /**
     * Verifies that starting a discussion and commenting are separate permissions.
     *
     * Given: a Ticket with a discussion and a Request Deny for starting discussions only.
     * Expect: starting another discussion answers 403, while commenting on the existing one succeeds.
     */
    @Tag("testcase:TICKETS-TC-0051:1AiG4XCF")
    @Test
    @Tag("requirement:TICKET-FR-0010")
    @DisplayName("lets people comment who may not start a discussion")
    void shouldAcceptCommentWhenStartingDiscussionIsDenied() {
        // Arrange
        UUID ticket = this.ticket("Comments only");
        String discussion = discussionsPath(ticket) + "/" + this.discussion(ticket, "Topic");
        this.deny("request", "POST", "/api/v0/tickets/[^/]+/discussions", "return true;");

        // Act
        int started = this.status(
            HttpMethod.POST,
            discussionsPath(ticket),
            "{\"title\":\"Denied\",\"description\":\"Denied\"}"
        );
        int commented = this.status(HttpMethod.POST, discussion + "/comments", "{\"body\":\"Allowed\"}");

        // Assert
        assertThat(started).isEqualTo(403);
        assertThat(commented).isEqualTo(201);
        assertThat(this.count("ticket_discussions")).isEqualTo(1);
    }

    /**
     * Verifies that people can take part in a discussion without the right to edit the Ticket.
     *
     * Given: a Ticket with a Request Deny for PATCH on its route.
     * Expect: editing the Ticket answers 403, while starting a discussion and commenting succeed.
     */
    @Tag("testcase:TICKETS-TC-0052:7GvDb_U-")
    @Test
    @Tag("requirement:TICKET-FR-0010")
    @DisplayName("lets people discuss a Ticket they may not edit")
    void shouldAcceptDiscussionWhenEditingTicketIsDenied() {
        // Arrange
        UUID ticket = this.ticket("Not editable");
        this.deny("request", "PATCH", "/api/v0/tickets/[^/]+", "return true;");

        // Act
        int edited = this.status(HttpMethod.PATCH, ticketPath(ticket), "{\"title\":\"Changed\"}");
        String discussion = discussionsPath(ticket) + "/" + this.discussion(ticket, "Topic");
        int commented = this.status(HttpMethod.POST, discussion + "/comments", "{\"body\":\"Allowed\"}");

        // Assert
        assertThat(edited).isEqualTo(403);
        assertThat(commented).isEqualTo(201);
    }

    /**
     * Verifies that a discussion outlives the name of the person who started it.
     *
     * Given: a discussion whose author's account was erased.
     * Expect: the discussion is still readable and its author has an identity but no name.
     */
    @Tag("testcase:TICKETS-TC-0053:iOkjXgOb")
    @Test
    @Tag("requirement:TICKET-FR-0011")
    @DisplayName("keeps a discussion without a name when its author was erased")
    void shouldOmitAuthorNameWhenAccountWasErased() {
        // Arrange
        UUID ticket = this.ticket("Orphaned");
        UUID discussion = this.discussion(ticket, "Topic");
        UUID erased = UUID.randomUUID();
        this.jdbc.update(
            "insert into users (id, status, tombstoned_at) values (?, 'TOMBSTONE', current_timestamp)",
            erased
        );
        this.jdbc.update("update ticket_discussions set created_by = ? where id = ?", erased, discussion);

        // Act
        JsonNode author = data(this.send(HttpMethod.GET, discussionsPath(ticket) + "/" + discussion, null)).path(
            "author"
        );

        // Assert
        assertThat(author.path("id").asString()).isEqualTo(erased.toString());
        assertThat(author.hasNonNull("displayName")).isFalse();
    }

    private static String ticketPath(UUID ticket) {
        return "/api/v0/tickets/" + ticket;
    }

    private static String discussionsPath(UUID ticket) {
        return ticketPath(ticket) + "/discussions";
    }

    private ResponseEntity<String> send(HttpMethod method, String path, @Nullable String json) {
        return this.api().send(method, path, Map.of(), json);
    }

    private int status(HttpMethod method, String path, @Nullable String json) {
        return this.send(method, path, json).getStatusCode().value();
    }

    private UUID discussion(UUID ticket, String title) {
        return id(
            this.send(
                HttpMethod.POST,
                discussionsPath(ticket),
                """
                {"title":"%s","description":"About %s"}
                """.formatted(title, title)
            )
        );
    }

    private static UUID id(ResponseEntity<String> created) {
        assertThat(created.getStatusCode().value()).as(created.getBody()).isEqualTo(201);
        return UUID.fromString(data(created).path("id").asString());
    }

    private static JsonNode data(ResponseEntity<String> response) {
        return body(response).path("data");
    }

    private static JsonNode error(ResponseEntity<String> response) {
        return body(response).path("error");
    }

    private static JsonNode body(ResponseEntity<String> response) {
        return JSON.readTree(Objects.requireNonNull(response.getBody()));
    }

    /// Adds a Deny to the Statements of the caller.
    private void deny(String scope, String method, String path, String policy) {
        UUID statement = this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    "deny-" + UUID.randomUUID(),
                    null,
                    "deny",
                    scope,
                    new StatementTarget(new StatementApiTarget(method, path)),
                    policy
                ).everywhere()
            );
        DirectStatements.replace(this.grants, this.systemUserId(), List.of(statement));
    }

    private UUID ticket(String title) {
        UUID type = this.ticketTypes.create(OWNER, "discussion-" + UUID.randomUUID(), "Type", List.of()).id();
        return AuditContexts.call(
            AuditContext.system("test", AuditExecutor.test("web-test"), AuditCause.job("seed-ticket")),
            () -> this.tickets.create(OWNER, type, title, "OPEN", Map.of(), this.systemUserId(), null)
        );
    }

    private UUID systemUserId() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );
    }

    private String systemUserName() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select first_name || ' ' || last_name from users where username = 'system'",
                String.class
            )
        );
    }

    private long auditedCreations(String entityType, UUID entityId) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                """
                select count(*) from audit_logs
                where entity_type = ? and entity_id = ? and operation = 'CREATE' and actor_id = ?
                """,
                Long.class,
                entityType,
                entityId.toString(),
                this.systemUserId()
            )
        );
    }

    private long count(String table) {
        return Objects.requireNonNull(this.jdbc.queryForObject("select count(*) from " + table, Long.class));
    }
}
