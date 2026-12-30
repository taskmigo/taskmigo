package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.zaxxer.hikari.HikariDataSource;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.TestPropertySource;

/// Explains decisions about work of a Project with the work of that Project.
@TestPropertySource(properties = "taskmigo.acl-log.recording=true")
@Tag("feature/access")
@Tag("feature/organizations")
@Tag("feature/ticket-fields")
@Tag("feature/tickets")
class ProjectWorkAclLogIntegrationTest extends ProjectWorkApiTestSupport {

    private static final Duration PATIENCE = Duration.ofSeconds(15);

    private final HikariDataSource connections;

    ProjectWorkAclLogIntegrationTest(ApplicationContext context) {
        super(context);
        this.connections = context.getBean(HikariDataSource.class);
    }

    /// Entries are written in order, so once the last request is stored the background writer is idle.
    @AfterEach
    void waitForWriter() {
        this.entry(this.get(this.operator, this.project.at("groups")));
        await()
            .atMost(PATIENCE)
            .until(() -> this.connections.getHikariPoolMXBean().getActiveConnections() == 0);
    }

    /**
     * Verifies that the ACL log names the Project of a request about its work and explains only its work.
     *
     * Given: a Field "score" in an Organization and another one in its Project, and an Object Allow of the Project that
     * compares it.
     * Expect: the entries of a read of the Project's Ticket and of an edit of its comment name the Project and that
     * Ticket or comment, and those for the Organization's Ticket and comment asked through the Project hold no object.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @DisplayName("explains work of a Project with the work of that Project")
    @Tag("testcase:ACCESS-TC-0267:IlQd9nub")
    void shouldExplainProjectWorkWithItsOwnFields() {
        // Arrange
        Work organizationWork = this.work(this.organization, "NUMBER", 5, "Organization ticket");
        Work work = this.work(this.project, "NUMBER", 7, "Project ticket");
        String tickets = "/api/v0/tickets";
        UUID role = this.role(
            this.project,
            "scored",
            this.create(
                this.project.administrator(),
                this.project,
                "statements",
                request("scored_request", "allow", "GET", tickets + "/[^/]+")
            ),
            this.create(
                this.project.administrator(),
                this.project,
                "statements",
                object("scored_object", "allow", "GET", tickets + "/[^/]+", "object.score > 6")
            )
        );
        UUID person = this.person();
        assertThat(this.grant(this.project.administrator(), this.project, person, role).status()).isEqualTo(200);

        // Act
        UUID administrator = this.project.administrator();
        Answer ownComment = this.edit(administrator, work.comment());
        Answer foreignComment = this.edit(administrator, organizationWork.comment());
        Answer own = this.get(person, this.project.at("tickets/" + work.ticket()));
        Answer foreign = this.get(person, this.project.at("tickets/" + organizationWork.ticket()));

        // Assert
        assertThat(own.status()).as(own.json().toString()).isEqualTo(200);
        assertThat(foreign.status()).isEqualTo(404);
        Map<String, @Nullable Object> ownEntry = this.entry(own);
        assertThat(ownEntry).containsEntry("allowed", true).containsEntry("object_state", "FOUND");
        assertThat(ownEntry)
            .containsEntry("access_scope_id", this.project.id())
            .containsEntry("access_scope_type", "PROJECT")
            .containsEntry("object_id", work.ticket());
        assertThat(JSON.readTree(String.valueOf(ownEntry.get("object_values_json")))).isEqualTo(
            JSON.readTree("{\"score\":7}")
        );
        assertThat(this.entry(foreign))
            .containsEntry("access_scope_id", this.project.id())
            .containsEntry("object_state", "MISSING")
            .containsEntry("object_values_json", null);
        assertThat(ownComment.status()).as(ownComment.json().toString()).isEqualTo(200);
        assertThat(this.entry(ownComment))
            .containsEntry("access_scope_id", this.project.id())
            .containsEntry("object_state", "FOUND")
            .containsEntry("object_id", work.comment());
        assertThat(foreignComment.status()).isEqualTo(404);
        assertThat(this.entry(foreignComment))
            .containsEntry("access_scope_id", this.project.id())
            .containsEntry("object_id", null)
            .containsEntry("object_values_json", null);
    }

    private Answer edit(UUID person, UUID comment) {
        return this.call(
            person,
            "PATCH",
            this.project.at("ticket-comments/" + comment),
            Map.of("body", "Edited", "version", 0)
        );
    }

    private Map<String, @Nullable Object> entry(Answer answer) {
        UUID request = UUID.fromString(answer.requestId());
        return await()
            .atMost(PATIENCE)
            .until(
                () -> this.jdbc.queryForList("select * from acl_log_entries where request_id = ?", request),
                rows -> !rows.isEmpty()
            )
            .getFirst();
    }
}
