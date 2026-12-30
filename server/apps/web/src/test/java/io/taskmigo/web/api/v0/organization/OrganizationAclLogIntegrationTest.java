package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.zaxxer.hikari.HikariDataSource;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.web.request.RequestIds;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "taskmigo.acl-log.recording=true")
@Tag("feature/access")
@Tag("feature/organizations")
@Tag("feature/ticket-fields")
@Tag("feature/tickets")
class OrganizationAclLogIntegrationTest extends OrganizationApiTestSupport {

    private static final Duration PATIENCE = Duration.ofSeconds(15);

    private final HikariDataSource connections;

    OrganizationAclLogIntegrationTest(
        JdbcTemplate jdbc,
        SubjectGrantAssignmentService grants,
        AccessScopeProvisioningService access,
        HikariDataSource connections
    ) {
        super(jdbc, grants, access);
        this.connections = connections;
    }

    /// Entries are written in order, so once the last request is stored the background writer is idle.
    @AfterEach
    void waitForWriter() {
        this.entry(this.get("/groups"));
        await()
            .atMost(PATIENCE)
            .until(() -> this.connections.getHikariPoolMXBean().getActiveConnections() == 0);
    }

    /**
     * Verifies that the ACL log explains a decision with the Fields of the Organization that the request selected.
     *
     * Given: a number Field "score" in the default Organization and another one in a second Organization, and an Object
     * Allow that compares it.
     * Expect: the entry of a read in the second Organization holds its value and an evaluated Statement.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @Tag("requirement:WORKSPACE-FR-0005")
    @DisplayName("explains a decision with the Fields of the selected Organization")
    @Tag("testcase:WORKSPACE-TC-0134:jQZNtfHy")
    void shouldLogValuesOfSelectedOrganizationWhenRuleNamesField() {
        // Arrange
        String second = this.organization("second", null);
        this.work(null, "NUMBER", "5", "First ticket");
        String ticket = this.work(second, "NUMBER", "7", "Second ticket").ticket();
        this.grant(statement("allow", "object", "GET", "/tickets/[^/]+", "object.score > 6").inOrganization(second));

        // Act
        ResponseEntity<String> answer = this.get(in("/tickets/" + ticket, second));

        // Assert
        Map<String, @Nullable Object> entry = this.entry(answer);
        assertThat(status(answer)).isEqualTo(200);
        assertThat(entry).containsEntry("allowed", true).containsEntry("object_state", "FOUND");
        assertThat(JSON.readTree(String.valueOf(entry.get("object_values_json")))).isEqualTo(
            JSON.readTree("{\"score\":7}")
        );
        assertThat(
            JSON.readTree(String.valueOf(entry.get("evaluations_json"))).findValuesAsString("outcome")
        ).containsOnly("ALLOWS");
    }

    /**
     * Verifies that the ACL log explains a change of a comment with that comment.
     *
     * Given: a comment and a deleted comment in a second Organization, and then an Object Deny for editing comments of
     * their discussion.
     * Expect: edit, delete and restore are logged as allowed with the comment found, and the refused edit as refused
     * with the value that decided it.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @Tag("requirement:WORKSPACE-FR-0005")
    @DisplayName("[#721] explains a change of a comment of the selected Organization with that comment")
    @Tag("testcase:WORKSPACE-TC-0188:q9Wos_9c")
    void shouldLogCommentWhenCommentOfSelectedOrganizationIsChanged() {
        // Arrange
        String second = this.organization("second", null);
        Work work = this.work(second, "NUMBER", "7", "Ticket");
        String comment = in("/ticket-comments/" + work.comment(), second);
        String restoration = in("/ticket-comments/" + work.deletedComment() + "/restore", second);

        // Act
        ResponseEntity<String> edited = this.patch(comment, "{\"body\":\"Edited\",\"version\":0}");
        ResponseEntity<String> restored = this.post(restoration, null);
        ResponseEntity<String> deleted = this.send(
            HttpMethod.DELETE,
            in("/ticket-comments/" + work.deletedComment(), second),
            null
        );
        this.grant(
            statement(
                "deny",
                "object",
                "PATCH",
                "/ticket-comments/[^/]+",
                "object.discussionId == \"" + work.discussion() + "\""
            ).inOrganization(second)
        );
        // Object Statements decide about comments of other people only.
        this.jdbc.update(
            "update ticket_comments set created_by = ? where id = ?",
            this.administrator,
            UUID.fromString(work.comment())
        );
        ResponseEntity<String> refused = this.patch(comment, "{\"body\":\"Refused\",\"version\":1}");

        // Assert
        for (ResponseEntity<String> answer : List.of(edited, restored, deleted)) {
            assertThat(status(answer)).as(answer.getBody()).isEqualTo(200);
            assertThat(this.entry(answer)).containsEntry("allowed", true).containsEntry("object_state", "FOUND");
        }
        Map<String, @Nullable Object> entry = this.entry(refused);
        assertThat(status(refused)).isNotEqualTo(200);
        assertThat(entry).containsEntry("allowed", false).containsEntry("object_state", "FOUND");
        assertThat(String.valueOf(entry.get("object_values_json"))).contains(work.discussion());
    }

    /**
     * Verifies that the ACL log tells nothing about a comment of another Organization.
     *
     * Given: a comment of the default Organization.
     * Expect: editing, deleting and restoring from a second Organization answer 404, and no entry names an object or
     * holds a value.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0005")
    @DisplayName("does not describe a comment of another Organization")
    @Tag("testcase:WORKSPACE-TC-0187:iwnPP1bi")
    void shouldNotLogCommentWhenItBelongsToAnotherOrganization() {
        // Arrange
        String second = this.organization("second", null);
        Work work = this.work(null, "NUMBER", "5", "Ticket");

        // Act
        List<ResponseEntity<String>> answers = List.of(
            this.patch(in("/ticket-comments/" + work.comment(), second), "{\"body\":\"Edited\",\"version\":0}"),
            this.send(HttpMethod.DELETE, in("/ticket-comments/" + work.comment(), second), null),
            this.post(in("/ticket-comments/" + work.deletedComment() + "/restore", second), null)
        );

        // Assert
        assertThat(answers).allSatisfy(answer -> {
            assertThat(status(answer)).as(answer.getBody()).isEqualTo(404);
            assertThat(this.entry(answer)).containsEntry("object_id", null).containsEntry("object_values_json", null);
        });
    }

    private Map<String, @Nullable Object> entry(ResponseEntity<String> answer) {
        UUID request = UUID.fromString(Objects.requireNonNull(answer.getHeaders().getFirst(RequestIds.HEADER)));
        return await()
            .atMost(PATIENCE)
            .until(
                () -> this.jdbc.queryForList("select * from acl_log_entries where request_id = ?", request),
                rows -> !rows.isEmpty()
            )
            .getFirst();
    }
}
