package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.ticket.discussion.application.api.CommentPurgeService;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/installation")
@Tag("feature/organizations")
@Tag("feature/search")
@Tag("feature/ticket-fields")
@Tag("feature/ticket-types")
@Tag("feature/tickets")
class OrganizationWorkApiIntegrationTest extends OrganizationApiTestSupport {

    private final CommentPurgeService purge;

    OrganizationWorkApiIntegrationTest(
        JdbcTemplate jdbc,
        SubjectGrantAssignmentService grants,
        AccessScopeProvisioningService access,
        CommentPurgeService purge
    ) {
        super(jdbc, grants, access);
        this.purge = purge;
    }

    /**
     * Verifies that lists, filters, sorting, totals and suggestions stay inside the selected Organization.
     *
     * Given: the default Organization with a number Field, its child with a text Field, and an unrelated root with a
     * number Field, all under the key "score" with a Type "task" and one Ticket.
     * Expect: each lists only its own work, filters and sorts by its own definition of the key, and describes only that
     * definition to an expression editor.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0003")
    @Tag("requirement:WORKSPACE-BR-0004")
    @Tag("requirement:WORKSPACE-FR-0005")
    @Tag("requirement:WORKSPACE-AC-0009")
    @DisplayName("lists, filters and describes only the work of the selected Organization")
    @Tag("testcase:WORKSPACE-TC-0124:NxvMLopl")
    @Tag("testcase:WORKSPACE-TC-0127:vZ8gAnuP")
    void shouldReturnOwnWorkWhenOrganizationsUseSameKeys() {
        // Arrange
        String child = this.organization("child", DEFAULT_ID);
        String root = this.organization("root", null);
        List<Work> all = List.of(
            this.work(null, "NUMBER", "5", "Default ticket"),
            this.work(child, "STRING", "\"five\"", "Child ticket"),
            this.work(root, "NUMBER", "7", "Root ticket")
        );

        // Act + Assert
        for (Work own : all) {
            String organization = own.organization();
            ResponseEntity<String> tickets = this.get(in("/tickets", organization));
            assertThat(data(tickets).findValuesAsString("id")).containsExactly(own.ticket());
            assertThat(total(tickets)).isEqualTo(1);
            assertThat(ids(this.get(in("/ticket-types", organization)))).containsExactly(own.type());
            assertThat(ids(this.get(in("/ticket-fields", organization)))).containsExactly(own.field());
            assertThat(total(this.get(in("/tickets?sortBy=score", organization)))).isEqualTo(1);
            assertThat(total(this.get(in("/tickets?filterBy=object.status == \"OPEN\"", organization)))).isEqualTo(1);
        }
        assertThat(total(this.get("/tickets?filterBy=object.score > 4"))).isEqualTo(1);
        assertThat(total(this.get(in("/tickets?filterBy=object.score > 6", root)))).isEqualTo(1);
        assertThat(total(this.get(in("/tickets?filterBy=object.score == \"five\"", child)))).isEqualTo(1);
        assertThat(status(this.get(in("/tickets?filterBy=object.score > 4", child)))).isEqualTo(400);
        String schema = "/language/schema?context=tickets.list";
        assertThat(data(this.get(in(schema, child))).toString()).isNotEqualTo(data(this.get(schema)).toString());
        assertThat(data(this.get(in(schema, DEFAULT_ID))).toString()).isEqualTo(data(this.get(schema)).toString());
    }

    /**
     * Verifies that an identity of another Organization is treated as unknown.
     *
     * Given: work in the default Organization and in a second one, and every read and change of one of them addressed
     * through the other.
     * Expect: each request answers with the status and error code of a random identity, in both directions, and nothing is
     * stored.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0004")
    @Tag("requirement:WORKSPACE-FR-0005")
    @Tag("requirement:WORKSPACE-AC-0009")
    @DisplayName("answers for foreign work as for unknown work")
    @Tag("testcase:WORKSPACE-TC-0125:rNWgTb7-")
    @Tag("testcase:WORKSPACE-TC-0126:BFoO_IPu")
    void shouldAnswerAsUnknownWhenIdentityBelongsToOtherOrganization() {
        // Arrange
        String second = this.organization("second", DEFAULT_ID);
        Work first = this.work(null, "NUMBER", "5", "First ticket");
        Work other = this.work(second, "NUMBER", "7", "Second ticket");
        Map<String, @Nullable Object> stored = this.stored();

        // Act + Assert
        for (List<Work> pair : List.of(List.of(first, other), List.of(other, first))) {
            Work own = pair.getFirst();
            Work foreign = pair.getLast();
            Map<String, ResponseEntity<String>> answers = this.address(own, foreign);
            Map<String, ResponseEntity<String>> unknown = this.address(own, unknown());
            assertThat(answers).allSatisfy((request, answer) -> {
                assertThat(status(answer)).as(request).isGreaterThanOrEqualTo(400).isLessThan(500);
                ResponseEntity<String> expected = Objects.requireNonNull(unknown.get(request));
                assertThat(status(answer)).as(request).isEqualTo(status(expected));
                assertThat(body(answer).path("error").path("code"))
                    .as(request)
                    .isEqualTo(body(expected).path("error").path("code"));
            });
        }
        assertThat(total(this.get("/tickets?ticketTypeId=" + other.type()))).isZero();
        assertThat(this.stored()).isEqualTo(stored);
    }

    /**
     * Verifies that a registry change stays inside its Organization.
     *
     * Given: two Organizations with a Field and a Type under the same keys.
     * Expect: renaming and archiving them in one leaves those of the other as they were.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0004")
    @DisplayName("changes Fields and Types of one Organization only")
    @Tag("testcase:WORKSPACE-TC-0128:2Bn8tQQJ")
    void shouldKeepOtherRegistryWhenFieldAndTypeChange() {
        // Arrange
        String second = this.organization("second", null);
        Work first = this.work(null, "NUMBER", "5", "First ticket");
        Work other = this.work(second, "NUMBER", "7", "Second ticket");
        JsonNode field = data(this.get("/ticket-fields/" + first.field()));
        JsonNode type = data(this.get("/ticket-types/" + first.type()));

        // Act
        ResponseEntity<String> renamedType = this.patch(
            in("/ticket-types/" + other.type(), second),
            "{\"name\":\"Renamed\",\"status\":\"RETIRED\"}"
        );
        ResponseEntity<String> archivedField = this.patch(
            in("/ticket-fields/" + other.field(), second),
            "{\"labels\":{\"en\":\"Renamed\"},\"status\":\"ARCHIVED\"}"
        );

        // Assert
        assertThat(status(renamedType)).as(renamedType.getBody()).isEqualTo(200);
        assertThat(status(archivedField)).as(archivedField.getBody()).isEqualTo(200);
        assertThat(data(this.get("/ticket-fields/" + first.field()))).isEqualTo(field);
        assertThat(data(this.get("/ticket-types/" + first.type()))).isEqualTo(type);
        assertThat(status(this.createTicket(null, first.type(), "Still possible", "{\"score\":1}"))).isEqualTo(201);
    }

    /**
     * Verifies that a new Organization inherits nothing and needs no Project for work.
     *
     * Given: a parent with work and a new child.
     * Expect: the child has no Fields, Types and Tickets, and accepts its own under the keys of the parent.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0003")
    @Tag("requirement:WORKSPACE-BR-0004")
    @Tag("requirement:WORKSPACE-FR-0005")
    @DisplayName("starts empty and takes work without a Project")
    @Tag("testcase:WORKSPACE-TC-0032:5VdaoBE8")
    @Tag("testcase:WORKSPACE-TC-0129:hsOAv7zG")
    void shouldStartEmptyWhenOrganizationIsCreated() {
        // Arrange
        String parent = this.organization("parent", null);
        this.work(parent, "NUMBER", "5", "Parent ticket");

        // Act
        String child = this.organization("child", parent);

        // Assert
        for (String resource : List.of("/tickets", "/ticket-types", "/ticket-fields")) {
            assertThat(data(this.get(in(resource, child))))
                .as(resource)
                .isEmpty();
        }
        this.work(child, "STRING", "\"own\"", "Child ticket");
        assertThat(total(this.get(in("/tickets", parent)))).isEqualTo(1);
    }

    /**
     * Verifies that reorganizing leaves work alone.
     *
     * Given: an Organization with work and a child with work.
     * Expect: after a move and a detach, all Tickets, discussions and histories of both read the same as before.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:WORKSPACE-AC-0007")
    @DisplayName("keeps all work when an Organization is moved")
    @Tag("testcase:WORKSPACE-TC-0109:A7DINj0l")
    void shouldKeepWorkWhenOrganizationIsMoved() {
        // Arrange
        String group = this.organization("group", null);
        String moved = this.organization("moved", null);
        String child = this.organization("child", moved);
        List<Work> works = List.of(
            this.work(moved, "NUMBER", "5", "Moved ticket"),
            this.work(child, "NUMBER", "7", "Child ticket")
        );
        List<String> before = works.stream().map(this::read).toList();

        // Act
        ResponseEntity<String> below = this.move(moved, group);
        List<String> afterMove = works.stream().map(this::read).toList();
        ResponseEntity<String> root = this.move(moved, null);

        // Assert
        assertThat(List.of(status(below), status(root))).containsOnly(200);
        assertThat(afterMove).isEqualTo(before);
        assertThat(works.stream().map(this::read).toList()).isEqualTo(before);
        assertThat(
            data(this.get("/organizations/" + child))
                .path("parentId")
                .asString()
        ).isEqualTo(moved);
    }

    /**
     * Verifies that archived work can be read but not changed.
     *
     * Given: an Organization with work that is then archived.
     * Expect: every read still answers as before, every change answers 409 and stores nothing, and restoring accepts
     * the same change again.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("requirement:WORKSPACE-AC-0008")
    @DisplayName("keeps the work of an archived Organization readable and unchanged")
    @Tag("testcase:WORKSPACE-TC-0117:mguQi3Ag")
    @Tag("testcase:WORKSPACE-TC-0118:18Gnngpc")
    @Tag("testcase:WORKSPACE-TC-0122:UVbwtngv")
    @Tag("testcase:WORKSPACE-TC-0123:2w-KRxc7")
    void shouldRefuseChangesWhenOrganizationIsArchived() {
        // Arrange
        String organization = this.organization("closing", null);
        Work work = this.work(organization, "NUMBER", "5", "Kept ticket");
        String before = this.read(work);
        this.archive(organization);
        Map<String, @Nullable Object> stored = this.stored();

        // Act
        Map<String, ResponseEntity<String>> changes = this.changes(work, work);

        // Assert
        assertThat(changes).allSatisfy((request, answer) ->
            assertThat(status(answer))
                .as(request + ": " + answer.getBody())
                .isEqualTo(409)
        );
        assertThat(this.stored()).isEqualTo(stored);
        assertThat(this.read(work)).isEqualTo(before);
        assertThat(total(this.get(in("/tickets?filterBy=object.score == 5", organization)))).isEqualTo(1);

        this.restore(organization);
        assertThat(
            status(this.patch(in("/tickets/" + work.ticket(), organization), "{\"title\":\"Changed\"}"))
        ).isEqualTo(200);
    }

    /**
     * Verifies that nobody is offered a change of a comment that an archived Organization refuses.
     *
     * Given: an Organization with a comment and a deleted comment of the caller.
     * Expect: the caller may edit and delete the first and restore the second, nothing of it while the Organization is
     * archived, and the texts of both stay as they were.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("requirement:TICKET-FR-0014")
    @DisplayName("offers no change of comments in an archived Organization")
    @Tag("testcase:WORKSPACE-TC-0119:vO5vhZIF")
    void shouldOfferNoCommentChangeWhenOrganizationIsArchived() {
        // Arrange
        String organization = this.organization("closing", null);
        Work work = this.work(organization, "NUMBER", "5", "Kept ticket");
        assertThat(this.offered(work, work.comment())).containsExactly("edit", "delete");
        assertThat(this.offered(work, work.deletedComment())).containsExactly("restore");

        // Act
        this.archive(organization);

        // Assert
        assertThat(this.offered(work, work.comment())).isEmpty();
        assertThat(this.offered(work, work.deletedComment())).isEmpty();

        this.restore(organization);
        String restoration = "/ticket-comments/" + work.deletedComment() + "/restore";
        assertThat(status(this.post(in(restoration, organization), null))).isEqualTo(200);
        assertThat(this.comments(work).findValuesAsString("body")).containsExactlyInAnyOrder(
            "Kept comment",
            "Deleted comment"
        );
    }

    /**
     * Verifies that archiving reveals no comment of a Ticket that the caller may not read.
     *
     * Given: an archived Organization with a comment and a deleted comment of a Ticket that an Object Deny hides.
     * Expect: editing, deleting and restoring them answer 404 like a random comment, and nothing is stored.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("requirement:TICKET-FR-0013")
    @DisplayName("answers for a hidden comment of an archived Organization as for an unknown one")
    @Tag("testcase:WORKSPACE-TC-0120:08bmADVR")
    void shouldAnswerAsUnknownWhenCommentOfArchivedOrganizationIsHidden() {
        // Arrange
        String organization = this.organization("closing", null);
        Work work = this.work(organization, "NUMBER", "7", "Hidden ticket");
        this.archive(organization);
        this.grant("deny", "object", "GET", "/tickets(/.*)?", "object.title == \"Hidden ticket\"");
        Map<String, @Nullable Object> stored = this.stored();

        // Act
        List<ResponseEntity<String>> answers = Stream.of(work, unknown())
            .flatMap(target -> this.commentChanges(organization, target).values().stream())
            .toList();

        // Assert
        assertThat(answers)
            .hasSize(6)
            .allSatisfy(answer -> {
                assertThat(status(answer)).as(answer.getBody()).isEqualTo(404);
                assertThat(answer.getBody()).contains("Unknown comment");
            });
        assertThat(this.stored()).isEqualTo(stored);
    }

    /**
     * Verifies that archiving does not extend how long the text of a deleted comment is kept.
     *
     * Given: an archived Organization with a deleted comment whose retention time ended.
     * Expect: the removal takes its text and leaves the other comment as it was.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("requirement:TICKET-FR-0015")
    @DisplayName("removes an expired comment of an archived Organization")
    @Tag("testcase:WORKSPACE-TC-0121:JOkxA-LM")
    void shouldPurgeExpiredCommentWhenOrganizationIsArchived() {
        // Arrange
        String organization = this.organization("closing", null);
        Work work = this.work(organization, "NUMBER", "5", "Kept ticket");
        this.jdbc.update(
            "update ticket_comments set expires_at = current_timestamp where id = ?",
            UUID.fromString(work.deletedComment())
        );
        this.archive(organization);

        // Act
        int purged = this.purge.purgeExpired();

        // Assert
        assertThat(purged).isEqualTo(1);
        assertThat(this.comments(work).findValuesAsString("purged")).containsExactly("true");
        assertThat(this.comments(work).findValuesAsString("body")).containsExactlyInAnyOrder("Kept comment", "");
    }

    /**
     * Verifies that a selection which names no Organization never falls back to the default one.
     *
     * Given: work in the default Organization, and an unknown, a malformed, an empty and a repeated selection.
     * Expect: reads and changes answer 403, like without permission, without data of the default Organization, and
     * nothing is stored.
     */
    @ParameterizedTest
    @ValueSource(
        strings = { "11111111-1111-1111-1111-111111111111", "acme", "", DEFAULT_ID + "&organizationId=" + DEFAULT_ID }
    )
    @Tag("requirement:WORKSPACE-FR-0005")
    @DisplayName("refuses a selection that names no Organization")
    @Tag("testcase:WORKSPACE-TC-0137:i9VLZwCt")
    void shouldRefuseRequestWhenSelectionNamesNoOrganization(String selection) {
        // Arrange
        Work work = this.work(null, "NUMBER", "5", "Default ticket");
        Map<String, @Nullable Object> stored = this.stored();
        List<ResponseEntity<String>> answers = new ArrayList<>();

        // Act
        answers.add(this.get(in("/tickets", selection)));
        answers.add(this.get(in("/tickets?filterBy=object.score > 4", selection)));
        answers.add(this.get(in("/tickets/" + work.ticket(), selection)));
        answers.add(this.get(in("/ticket-types", selection)));
        answers.add(this.get(in("/ticket-fields", selection)));
        answers.add(this.get(in("/language/schema?context=tickets.list", selection)));
        answers.add(this.createTicket(selection, work.type(), "Misplaced", "{}"));

        // Assert
        assertThat(answers).allSatisfy(answer -> {
            assertThat(status(answer)).as(answer.getBody()).isEqualTo(403);
            assertThat(answer.getBody()).doesNotContain("Default ticket", "score");
        });
        assertThat(this.stored()).isEqualTo(stored);
    }

    /**
     * Verifies that the address of another Organization is no way around a Deny.
     *
     * Given: two Organizations with a number Field "score", an Object Deny for Tickets with a score above 6, and a
     * Request Deny for creating Tickets.
     * Expect: in each Organization the Deny hides the Ticket with the higher score and its history, keeps the other one
     * readable, and refuses a new Ticket.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0005")
    @Tag("requirement:WORKSPACE-FR-0006")
    @DisplayName("applies an access rule alike in every Organization")
    @Tag("testcase:WORKSPACE-TC-0131:ipdLcEM2")
    void shouldApplyDenyWhenOtherOrganizationIsSelected() {
        // Arrange
        String second = this.organization("second", null);
        List<Work> works = List.of(
            this.work(null, "NUMBER", "5", "First ticket"),
            this.work(second, "NUMBER", "5", "Second ticket")
        );
        List<String> hidden = works
            .stream()
            .map(work -> id(this.createTicket(work.organization(), work.type(), "Hidden", "{\"score\":7}")))
            .toList();
        for (String organization : List.of(DEFAULT_ID, second)) {
            this.grant(
                statement("deny", "object", "GET", "/tickets(/.*)?", "object.score > 6").inOrganization(organization)
            );
        }
        this.grant("deny", "request", "POST", "/tickets", "return true;");

        // Act + Assert
        for (int index = 0; index < works.size(); index++) {
            Work work = works.get(index);
            String organization = work.organization();
            String ticket = "/tickets/" + hidden.get(index);
            assertThat(status(this.get(in(ticket, organization)))).isEqualTo(404);
            assertThat(status(this.get(in(ticket + "/history", organization)))).isEqualTo(404);
            assertThat(status(this.get(in("/tickets/" + work.ticket(), organization)))).isEqualTo(200);
            assertThat(data(this.get(in("/tickets", organization))).findValuesAsString("id")).containsExactly(
                work.ticket()
            );
            assertThat(status(this.createTicket(organization, work.type(), "Denied", "{}"))).isEqualTo(403);
        }
    }

    /**
     * Verifies that a rule about a Field belongs to the Organization that has the Field.
     *
     * Given: the number Field "score" in the default Organization, one Organization without that Field and one where it is
     * a text.
     * Expect: a rule that compares it with a number is refused for both, for every Organization and for the Instance. Made
     * for the default Organization, it hides a Ticket there and nothing in the others.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @DisplayName("accepts a rule about a Field only for the Organization that has it")
    @Tag("testcase:WORKSPACE-TC-0134:jQZNtfHy")
    void shouldLimitRuleToOrganizationWhenItNamesField() {
        // Arrange
        Work first = this.work(null, "NUMBER", "7", "First ticket");
        String empty = this.organization("empty", null);
        String text = this.organization("text", null);
        Work other = this.work(text, "STRING", "\"seven\"", "Text ticket");
        CreateStatementRequest rule = statement("deny", "object", "GET", "/tickets(/.*)?", "object.score > 6");

        // Act
        List<Integer> refused = Stream.of(
            rule,
            rule.everywhere(),
            rule.inOrganization(empty),
            rule.inOrganization(text)
        )
            .map(statement -> status(this.post("/statements", JSON.writeValueAsString(statement))))
            .toList();
        this.grant(rule.inOrganization(DEFAULT_ID));

        // Assert
        assertThat(refused).containsOnly(400).hasSize(4);
        assertThat(status(this.get("/tickets/" + first.ticket()))).isEqualTo(404);
        assertThat(status(this.get(in("/tickets/" + other.ticket(), text)))).isEqualTo(200);
        assertThat(status(this.get(in("/tickets", empty)))).isEqualTo(200);
    }

    /**
     * Verifies that the rule about the history of Tickets, which every installation has for Administrators, holds in
     * every Organization.
     *
     * Given: a Deny like the installed one for the history of Tickets that somebody else created, and a Ticket of the caller and
     * one of another User, both in a second Organization.
     * Expect: the history of the own Ticket is readable, while that of the other one answers 404.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0006")
    @Tag("requirement:AUDIT-FR-0012")
    @DisplayName("hides the history of Tickets that somebody else created in every Organization")
    @Tag("testcase:WORKSPACE-TC-0132:33MNv0aB")
    void shouldHideHistoryWhenTicketOfOtherOrganizationHasOtherCreator() {
        // Arrange
        String second = this.organization("second", null);
        Work work = this.work(second, "NUMBER", "5", "Own ticket");
        String other = id(this.createTicket(second, work.type(), "Other ticket", "{}"));
        UUID creator = UUID.randomUUID();
        this.jdbc.update(
            "insert into users (id, status, tombstoned_at) values (?, 'TOMBSTONE', current_timestamp)",
            creator
        );
        this.jdbc.update("update tickets set created_by = ? where id = ?", creator, UUID.fromString(other));
        this.grant("deny", "object", "GET", "/tickets/.*/history", "object.createdBy != principal.id");

        // Act
        int own = status(this.get(in("/tickets/" + work.ticket() + "/history", second)));
        ResponseEntity<String> foreign = this.get(in("/tickets/" + other + "/history", second));

        // Assert
        assertThat(own).isEqualTo(200);
        assertThat(status(foreign)).isEqualTo(404);
        assertThat(foreign.getBody()).doesNotContain("Other ticket");
        assertThat(status(this.get(in("/tickets/" + other, second)))).isEqualTo(200);
    }

    /**
     * Verifies that the address of created work can be followed.
     *
     * Given: a Type, a Ticket and a discussion created in a second Organization and in the default one.
     * Expect: each answer names an address that reads the created work, and only the second Organization is named.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0005")
    @DisplayName("names an address in the same Organization for created work")
    @Tag("testcase:WORKSPACE-TC-0133:YWgyAvtt")
    void shouldNameReadableLocationWhenWorkIsCreated() {
        // Arrange
        String second = this.organization("second", null);
        Work first = this.work(null, "NUMBER", "5", "First ticket");
        Work other = this.work(second, "NUMBER", "7", "Second ticket");

        for (Work work : List.of(first, other)) {
            // Act
            List<String> locations = List.of(
                this.createType(work.organization(), "bug", work.field()),
                this.createTicket(work.organization(), work.type(), "New", "{}"),
                this.post(
                    in("/tickets/" + work.ticket() + "/discussions", work.organization()),
                    "{\"title\":\"New\",\"description\":\"New\"}"
                )
            )
                .stream()
                .map(created -> String.valueOf(created.getHeaders().getLocation()))
                .toList();

            // Assert
            assertThat(locations).allSatisfy(location -> {
                assertThat(location.contains("organizationId")).isEqualTo(work.organization() != null);
                assertThat(this.api().getStatus(location)).as(location).isEqualTo(200);
            });
        }
    }

    /// Reads and changes the work of one Organization through the address of another.
    private Map<String, ResponseEntity<String>> address(Work own, Work foreign) {
        String organization = own.organization();
        Map<String, ResponseEntity<String>> answers = this.changes(own, foreign);
        String ticket = "/tickets/" + foreign.ticket();
        for (String path : List.of(
            ticket,
            ticket + "/history",
            ticket + "/discussions",
            ticket + "/discussions/" + foreign.discussion(),
            ticket + "/discussions/" + foreign.discussion() + "/comments",
            ticket + "/discussions/" + foreign.discussion() + "/comments/" + foreign.comment() + "/revisions",
            "/tickets/" + own.ticket() + "/discussions/" + foreign.discussion(),
            "/tickets/" +
                own.ticket() +
                "/discussions/" +
                own.discussion() +
                "/comments/" +
                foreign.comment() +
                "/revisions",
            "/ticket-types/" + foreign.type(),
            "/ticket-types/" + foreign.type() + "/templates",
            "/ticket-types/" + foreign.type() + "/templates/" + foreign.template(),
            "/ticket-types/" + own.type() + "/templates/" + foreign.template(),
            "/ticket-fields/" + foreign.field()
        )) {
            answers.put("GET " + position(path, foreign), this.get(in(path, organization)));
        }
        answers.put("type with a foreign Field", this.createType(organization, "mixed", foreign.field()));
        answers.put(
            "template with a foreign Field",
            this.newTemplate(own, own.type(), own.template(), foreign.field())
        );
        return answers;
    }

    /// Tries every change of work.
    private Map<String, ResponseEntity<String>> changes(Work own, Work target) {
        String organization = own.organization();
        String ticket = "/tickets/" + target.ticket();
        Map<String, ResponseEntity<String>> answers = new LinkedHashMap<>();
        answers.put("new Ticket", this.createTicket(organization, target.type(), "New", "{}"));
        answers.put("Ticket", this.patch(in(ticket, organization), "{\"title\":\"Changed\"}"));
        answers.put(
            "new discussion",
            this.post(in(ticket + "/discussions", organization), "{\"title\":\"New\",\"description\":\"New\"}")
        );
        answers.put(
            "new comment",
            this.post(
                in(ticket + "/discussions/" + target.discussion() + "/comments", organization),
                "{\"body\":\"New\"}"
            )
        );
        answers.putAll(this.commentChanges(organization, target));
        answers.put("Type", this.patch(in("/ticket-types/" + target.type(), organization), "{\"name\":\"Changed\"}"));
        answers.put("Template", this.newTemplate(own, target.type(), target.template(), own.field()));
        answers.put(
            "Field",
            this.patch(in("/ticket-fields/" + target.field(), organization), "{\"labels\":{\"en\":\"Changed\"}}")
        );
        if (own.equals(target)) {
            answers.put("new Type", this.createType(organization, "late", own.field()));
            answers.put(
                "new Field",
                this.post(
                    in("/ticket-fields", organization),
                    "{\"key\":\"late\",\"labels\":{\"en\":\"Late\"},\"dataType\":\"STRING\"}"
                )
            );
        }
        return answers;
    }

    private JsonNode comments(Work work) {
        String comments = "/tickets/" + work.ticket() + "/discussions/" + work.discussion() + "/comments";
        return data(this.get(in(comments, work.organization())));
    }

    /// Names what the caller is told to be able to do with a comment.
    private List<String> offered(Work work, String comment) {
        JsonNode permissions = this.comments(work)
            .valueStream()
            .filter(listed -> listed.path("id").asString().equals(comment))
            .findFirst()
            .orElseThrow()
            .path("permissions");
        return List.of("edit", "delete", "restore")
            .stream()
            .filter(action -> permissions.path(action).asBoolean())
            .toList();
    }

    /// Tries every change of an existing comment.
    private Map<String, ResponseEntity<String>> commentChanges(@Nullable String organization, Work target) {
        Map<String, ResponseEntity<String>> answers = new LinkedHashMap<>();
        answers.put(
            "comment",
            this.patch(in("/ticket-comments/" + target.comment(), organization), "{\"body\":\"Changed\",\"version\":0}")
        );
        answers.put(
            "deletion of a comment",
            this.send(HttpMethod.DELETE, in("/ticket-comments/" + target.comment(), organization), null)
        );
        answers.put(
            "restoration of a comment",
            this.post(in("/ticket-comments/" + target.deletedComment() + "/restore", organization), null)
        );
        return answers;
    }

    private ResponseEntity<String> newTemplate(Work own, String type, String expected, String field) {
        return this.post(
            in("/ticket-types/" + type + "/templates", own.organization()),
            """
            {"expectedTemplateVersionId":"%s","fields":[{"fieldId":"%s","required":true}]}
            """.formatted(expected, field)
        );
    }

    /// Collects everything that can be read about the work, without the request identifiers.
    private String read(Work work) {
        String ticket = "/tickets/" + work.ticket();
        return List.of(
            ticket,
            ticket + "/history",
            ticket + "/discussions/" + work.discussion(),
            ticket + "/discussions/" + work.discussion() + "/comments/" + work.comment() + "/revisions",
            "/ticket-types/" + work.type(),
            "/ticket-types/" + work.type() + "/templates",
            "/ticket-fields/" + work.field()
        )
            .stream()
            .map(path -> this.get(in(path, work.organization())))
            .peek(answer -> assertThat(status(answer)).isEqualTo(200))
            .map(answer -> data(answer).toString())
            .toList()
            .toString();
    }

    private static List<String> ids(ResponseEntity<String> response) {
        return data(response)
            .valueStream()
            .map(item -> item.path("id").asString())
            .toList();
    }

    /// Names a path by the place of its foreign identities, so that two attempts can be compared.
    private static String position(String path, Work foreign) {
        return path
            .replace(foreign.ticket(), "ticket")
            .replace(foreign.discussion(), "discussion")
            .replace(foreign.comment(), "comment")
            .replace(foreign.type(), "type")
            .replace(foreign.template(), "template")
            .replace(foreign.field(), "field");
    }

    private static Work unknown() {
        return new Work(null, random(), random(), random(), random(), random(), random(), random());
    }

    private static String random() {
        return UUID.randomUUID().toString();
    }
}
