package io.taskmigo.web.api.v0.ticket;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.discussion.application.api.CommentPurgeService;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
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
@Tag("feature/tickets")
class TicketCommentLifecycleApiIntegrationTest extends ApiIntegrationTestSupport {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String RETENTION = "/api/v0/configuration/comment-retention";

    private final TicketTypeService ticketTypes;
    private final TicketService tickets;
    private final SubjectGrantAssignmentService grants;
    private final CommentPurgeService purge;
    private final JdbcTemplate jdbc;

    TicketCommentLifecycleApiIntegrationTest(
        TicketTypeService ticketTypes,
        TicketService tickets,
        SubjectGrantAssignmentService grants,
        CommentPurgeService purge,
        JdbcTemplate jdbc
    ) {
        this.ticketTypes = ticketTypes;
        this.tickets = tickets;
        this.grants = grants;
        this.purge = purge;
        this.jdbc = jdbc;
    }

    /**
     * Given: a comment that its author edits twice, once without a change and once from a stale version.
     * Expect: the latest text, one revision per real change after the original, and a conflict for the stale one.
     */
    @Test
    @DisplayName("keeps every revision of a comment and refuses a stale edit")
    void shouldKeepRevisionsWhenCommentIsEdited() {
        // Arrange
        Comment comment = this.comment("First");

        // Act
        assertThat(this.edit(comment, "First", 0)).isEqualTo(200);
        assertThat(this.edit(comment, "Second", 0)).isEqualTo(200);
        assertThat(this.edit(comment, "Third", 1)).isEqualTo(200);
        int stale = this.edit(comment, "Lost", 1);

        // Assert
        assertThat(stale).isEqualTo(409);
        JsonNode listed = this.listed(comment);
        assertThat(listed.path("body").asString()).isEqualTo("Third");
        assertThat(listed.path("version").asInt()).isEqualTo(2);
        assertThat(listed.hasNonNull("editedAt")).isTrue();
        JsonNode revisions = data(this.send(HttpMethod.GET, comment.revisions(), null));
        assertThat(revisions.findValuesAsString("body")).containsExactly("First", "Second", "Third");
        assertThat(revisions.findValuesAsString("number")).containsExactly("1", "2", "3");
    }

    /**
     * Given: an edited comment that is deleted, restored, and deleted again after the retention setting changed.
     * Expect: no content while deleted, everything back after the restoration, and a deadline taken at each deletion.
     */
    @Tag("testcase:TICKETS-TC-0075:Wr7A9H85")
    @Test
    @DisplayName("hides a deleted comment and restores it with its history")
    void shouldRestoreContentAndHistoryWhenDeletedCommentIsRestored() {
        // Arrange
        Comment comment = this.comment("First");
        this.edit(comment, "Second", 0);
        String created = this.listed(comment).path("createdAt").asString();

        // Act
        assertThat(this.status(HttpMethod.DELETE, comment.path(), null)).isEqualTo(200);
        JsonNode deleted = this.listed(comment);

        // Assert
        assertThat(deleted.hasNonNull("body")).isFalse();
        assertThat(deleted.hasNonNull("editedAt")).isFalse();
        assertThat(deleted.path("deletion").path("restorable").asBoolean()).isTrue();
        assertThat(deleted.path("permissions").path("restore").asBoolean()).isTrue();
        assertThat(deleted.path("permissions").path("edit").asBoolean()).isFalse();
        assertThat(this.status(HttpMethod.GET, comment.revisions(), null)).isEqualTo(404);
        assertThat(this.edit(comment, "While deleted", 2)).isEqualTo(409);
        assertThat(this.status(HttpMethod.DELETE, comment.path(), null)).isEqualTo(409);
        String firstDeadline = deleted.path("deletion").path("expiresAt").asString();

        this.send(HttpMethod.PATCH, RETENTION, "{\"days\":30}");
        assertThat(this.listed(comment).path("deletion").path("expiresAt").asString()).isEqualTo(firstDeadline);
        assertThat(this.status(HttpMethod.POST, comment.path() + "/restore", null)).isEqualTo(200);
        JsonNode restored = this.listed(comment);
        assertThat(restored.path("body").asString()).isEqualTo("Second");
        assertThat(restored.path("createdAt").asString()).isEqualTo(created);
        assertThat(data(this.send(HttpMethod.GET, comment.revisions(), null))).hasSize(2);

        this.send(HttpMethod.DELETE, comment.path(), null);
        assertThat(this.jdbc.queryForObject("select retention_days from ticket_comments", Integer.class)).isEqualTo(30);
        assertThat(this.count("ticket_comment_events")).isEqualTo(3);
    }

    /**
     * Given: a deleted, edited comment whose retention expired, before and after the purge runs, twice.
     * Expect: restoration is refused at once; the purge removes every copy of the text and keeps the tombstone.
     */
    @Test
    @DisplayName("purges every copy of an expired comment and keeps its tombstone")
    void shouldPurgeContentWhenRetentionExpired() {
        // Arrange
        Comment comment = this.comment("Secret original");
        this.edit(comment, "Secret edit", 0);
        this.send(HttpMethod.DELETE, comment.path(), null);
        this.jdbc.update("update ticket_comments set expires_at = current_timestamp");

        // Act + Assert
        assertThat(this.status(HttpMethod.POST, comment.path() + "/restore", null)).isEqualTo(409);
        assertThat(this.listed(comment).path("deletion").path("restorable").asBoolean()).isFalse();
        assertThat(this.listed(comment).path("permissions").path("restore").asBoolean()).isFalse();
        assertThat(this.purge.purgeExpired()).isEqualTo(1);
        assertThat(this.purge.purgeExpired()).isZero();

        JsonNode tombstone = this.listed(comment);
        assertThat(tombstone.path("deletion").path("purged").asBoolean()).isTrue();
        assertThat(tombstone.hasNonNull("body")).isFalse();
        assertThat(this.count("ticket_comment_revisions")).isZero();
        assertThat(
            this.jdbc.queryForObject("select count(*) from audit_logs where changes_json like '%Secret%'", Long.class)
        ).isZero();
        assertThat(this.status(HttpMethod.POST, comment.path() + "/restore", null)).isEqualTo(409);
    }

    /**
     * Given: a comment of another person and a caller who is System Operator.
     * Expect: no change without an Object Statement for comments, and the change once one allows it.
     */
    @Test
    @DisplayName("lets only the author or an explicit grant change a comment")
    void shouldRefuseChangesWhenCallerIsNotAuthorAndHasNoGrant() {
        // Arrange
        Comment comment = this.comment("Theirs");
        this.giveToSomeoneElse(comment);

        // Act + Assert
        assertThat(this.listed(comment).path("permissions").path("edit").asBoolean()).isFalse();
        assertThat(this.listed(comment).path("permissions").path("delete").asBoolean()).isFalse();
        assertThat(this.edit(comment, "Mine", 0)).isEqualTo(404);
        assertThat(this.status(HttpMethod.DELETE, comment.path(), null)).isEqualTo(404);
        assertThat(this.listed(comment).path("body").asString()).isEqualTo("Theirs");

        this.statement("allow", "object", "DELETE", "/api/v0/ticket-comments/[^/]+", "true");
        assertThat(this.listed(comment).path("permissions").path("delete").asBoolean()).isTrue();
        assertThat(this.listed(comment).path("permissions").path("edit").asBoolean()).isFalse();
        assertThat(this.status(HttpMethod.DELETE, comment.path(), null)).isEqualTo(200);
    }

    /**
     * Given: comments and discussions listed in either order, and a comment addressed through another discussion.
     * Expect: both orders by creation, and not found for the wrong discussion.
     */
    @Test
    @DisplayName("lists in either order and refuses a comment of another discussion")
    void shouldFollowRequestedOrderWhenListing() {
        // Arrange
        Comment first = this.comment("First");
        this.send(HttpMethod.POST, first.discussion() + "/comments", "{\"body\":\"Second\"}");
        String other =
            first.discussions() +
            "/" +
            id(this.send(HttpMethod.POST, first.discussions(), "{\"title\":\"Other\",\"description\":\"Other\"}"));

        // Act + Assert
        assertThat(
            data(this.send(HttpMethod.GET, first.discussion() + "/comments?order=desc", null)).findValuesAsString(
                "body"
            )
        ).containsExactly("Second", "First");
        assertThat(
            data(this.send(HttpMethod.GET, first.discussions() + "?order=asc", null)).findValuesAsString("title")
        ).containsExactly("Topic", "Other");
        assertThat(this.status(HttpMethod.GET, first.discussions() + "?order=latest", null)).isEqualTo(400);
        assertThat(this.status(HttpMethod.GET, other + "/comments/" + first.id() + "/revisions", null)).isEqualTo(404);
    }

    /**
     * Given: the initial retention setting and values that are not from 1 to 3650 days.
     * Expect: 7 days, refusals that change nothing, and one audit event for the real change.
     */
    @Test
    @DisplayName("keeps a validated and audited retention setting")
    void shouldAuditRetentionWhenItChanges() {
        // Act + Assert
        assertThat(
            data(this.send(HttpMethod.GET, RETENTION, null))
                .path("days")
                .asInt()
        ).isEqualTo(7);
        assertThat(this.status(HttpMethod.PATCH, RETENTION, "{\"days\":0}")).isEqualTo(422);
        assertThat(this.status(HttpMethod.PATCH, RETENTION, "{\"days\":3651}")).isEqualTo(422);
        assertThat(this.status(HttpMethod.PATCH, RETENTION, "{}")).isEqualTo(422);
        assertThat(this.status(HttpMethod.PATCH, RETENTION, "{\"days\":14}")).isEqualTo(200);
        assertThat(
            data(this.send(HttpMethod.GET, RETENTION, null))
                .path("days")
                .asInt()
        ).isEqualTo(14);
        assertThat(
            this.jdbc.queryForObject("select count(*) from audit_logs where entity_type = 'configuration'", Long.class)
        ).isEqualTo(1);
    }

    /**
     * Given: two edits of the same version sent at the same time, then an expired comment that is restored while it is
     * purged.
     * Expect: one edit wins and the other conflicts; the restoration fails and the content is gone.
     */
    @Tag("testcase:TICKETS-TC-0066:RxFhFXMk")
    @Test
    @DisplayName("does not lose a change or resurrect content when requests run at the same time")
    void shouldKeepOneOutcomeWhenChangesAreConcurrent() throws Exception {
        // Arrange
        Comment comment = this.comment("First");

        try (ExecutorService threads = Executors.newFixedThreadPool(2)) {
            // Act
            Future<Integer> one = threads.submit(() -> this.edit(comment, "One", 0));
            Future<Integer> two = threads.submit(() -> this.edit(comment, "Two", 0));

            // Assert
            assertThat(List.of(one.get(), two.get())).containsExactlyInAnyOrder(200, 409);
            assertThat(this.count("ticket_comment_revisions")).isEqualTo(2);

            // Arrange
            this.send(HttpMethod.DELETE, comment.path(), null);
            this.jdbc.update("update ticket_comments set expires_at = current_timestamp");

            // Act
            Future<Integer> restore = threads.submit(() ->
                this.status(HttpMethod.POST, comment.path() + "/restore", null)
            );
            Future<Integer> purged = threads.submit(this.purge::purgeExpired);

            // Assert
            assertThat(restore.get()).isEqualTo(409);
            assertThat(purged.get()).isEqualTo(1);
            assertThat(this.count("ticket_comment_revisions")).isZero();
        }
    }

    private record Comment(String discussions, String discussion, UUID id) {
        String path() {
            return "/api/v0/ticket-comments/" + this.id;
        }

        String revisions() {
            return this.discussion + "/comments/" + this.id + "/revisions";
        }
    }

    private Comment comment(String body) {
        UUID type = this.ticketTypes.create(OWNER, "comment-" + UUID.randomUUID(), "Type", List.of()).id();
        UUID ticket = AuditContexts.call(
            AuditContext.system("test", AuditExecutor.test("web-test"), AuditCause.job("seed-ticket")),
            () -> this.tickets.create(OWNER, type, "Ticket", "OPEN", Map.of(), this.systemUserId(), null)
        );
        String discussions = "/api/v0/tickets/" + ticket + "/discussions";
        String discussion =
            discussions +
            "/" +
            id(this.send(HttpMethod.POST, discussions, "{\"title\":\"Topic\",\"description\":\"Topic\"}"));
        UUID id = id(this.send(HttpMethod.POST, discussion + "/comments", "{\"body\":\"" + body + "\"}"));
        return new Comment(discussions, discussion, id);
    }

    private void giveToSomeoneElse(Comment comment) {
        UUID someone = UUID.randomUUID();
        this.jdbc.update(
            "insert into users (id, status, tombstoned_at) values (?, 'TOMBSTONE', current_timestamp)",
            someone
        );
        this.jdbc.update("update ticket_comments set created_by = ? where id = ?", someone, comment.id());
    }

    private int edit(Comment comment, String body, long version) {
        return this.status(HttpMethod.PATCH, comment.path(), "{\"body\":\"" + body + "\",\"version\":" + version + "}");
    }

    private JsonNode listed(Comment comment) {
        for (JsonNode listed : data(this.send(HttpMethod.GET, comment.discussion() + "/comments", null))) {
            if (listed.path("id").asString().equals(comment.id().toString())) {
                return listed;
            }
        }
        throw new AssertionError("The comment is not listed");
    }

    private void statement(String effect, String scope, String method, String path, String policy) {
        UUID statement = this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    effect + "-" + UUID.randomUUID(),
                    null,
                    effect,
                    scope,
                    new StatementTarget(new StatementApiTarget(method, path)),
                    policy
                ).everywhere()
            );
        DirectStatements.replace(this.grants, this.systemUserId(), List.of(statement));
    }

    private ResponseEntity<String> send(HttpMethod method, String path, @Nullable String json) {
        return this.api().send(method, path, Map.of(), json);
    }

    private int status(HttpMethod method, String path, @Nullable String json) {
        return this.send(method, path, json).getStatusCode().value();
    }

    private static UUID id(ResponseEntity<String> created) {
        assertThat(created.getStatusCode().value()).as(created.getBody()).isEqualTo(201);
        return UUID.fromString(data(created).path("id").asString());
    }

    private static JsonNode data(ResponseEntity<String> response) {
        return JSON.readTree(Objects.requireNonNull(response.getBody())).path("data");
    }

    private UUID systemUserId() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );
    }

    private long count(String table) {
        return Objects.requireNonNull(this.jdbc.queryForObject("select count(*) from " + table, Long.class));
    }
}
