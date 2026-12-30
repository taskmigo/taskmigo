package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/general")
@Tag("feature/organizations")
@Tag("feature/people")
@Tag("feature/ticket-fields")
@Tag("feature/ticket-types")
@Tag("feature/tickets")
class OrganizationApiIntegrationTest extends OrganizationApiTestSupport {

    OrganizationApiIntegrationTest(
        JdbcTemplate jdbc,
        SubjectGrantAssignmentService grants,
        AccessScopeProvisioningService access
    ) {
        super(jdbc, grants, access);
    }

    /**
     * Verifies that an Organization keeps its identity through every change of its place and name.
     *
     * Given: a root and an Organization that is created below it with a key in capital letters.
     * Expect: renaming, moving below the default Organization and detaching answer with the new state, while identity,
     * key and creation time stay the same.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("creates, renames, moves and detaches an Organization without changing its identity")
    @Tag("testcase:WORKSPACE-TC-0104:tAAYViC0")
    @Tag("testcase:WORKSPACE-TC-0113:ke2ZwdQc")
    void shouldKeepIdentityWhenOrganizationIsChanged() {
        // Arrange
        String group = this.organization("group", null);
        JsonNode created = data(this.create(" ACME ", " Acme ", group));
        String id = created.path("id").asString();

        // Act
        JsonNode renamed = data(this.rename(id, "Acme Việt Nam"));
        JsonNode moved = data(this.move(id, DEFAULT_ID));
        JsonNode detached = data(this.move(id, null));

        // Assert
        assertThat(created.path("key").asString()).isEqualTo("acme");
        assertThat(created.path("name").asString()).isEqualTo("Acme");
        assertThat(created.path("parentId").asString()).isEqualTo(group);
        assertThat(created.path("status").asString()).isEqualTo("ACTIVE");
        assertThat(renamed.path("name").asString()).isEqualTo("Acme Việt Nam");
        assertThat(moved.path("parentId").asString()).isEqualTo(DEFAULT_ID);
        assertThat(detached.path("parentId").isNull()).isTrue();
        for (JsonNode state : List.of(renamed, moved, detached)) {
            assertThat(state.path("id")).isEqualTo(created.path("id"));
            assertThat(state.path("key")).isEqualTo(created.path("key"));
            assertThat(state.path("createdAt")).isEqualTo(created.path("createdAt"));
        }
        assertThat(data(this.get("/organizations/" + id))).isEqualTo(detached);
        assertThat(data(this.get("/organizations")).findValuesAsString("key")).containsExactly(
            "acme",
            "default",
            "group"
        );
    }

    /**
     * Verifies that a name identifies nothing and may repeat.
     *
     * Given: a root and two Organizations below it, all with the same name and different keys.
     * Expect: all three are created and listed with that name.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("creates several Organizations with one name")
    @Tag("testcase:WORKSPACE-TC-0112:Sw-KTaG_")
    void shouldAcceptNameWhenOtherOrganizationHasIt() {
        // Arrange
        String parent = id(this.create("acme", "Acme", null));

        // Act
        List<Integer> created = List.of(
            status(this.create("acme-1", "Acme", parent)),
            status(this.create("acme-2", "Acme", parent))
        );

        // Assert
        assertThat(created).containsOnly(201);
        assertThat(data(this.get("/organizations")).findValuesAsString("name"))
            .filteredOn("Acme"::equals)
            .hasSize(3);
    }

    /**
     * Verifies that a refused change is reported and leaves every Organization as it was.
     *
     * Given: a chain of five Organizations, an archived root and a used key.
     * Expect: 409 for a cycle, a sixth level, an archived parent and a used key, 400 for an unknown parent, a blank name
     * and an invalid key, 404 for an unknown Organization, and no change or history event.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("requirement:WORKSPACE-BR-0003")
    @Tag("requirement:WORKSPACE-AC-0006")
    @Tag("requirement:AUDIT-FR-0015")
    @DisplayName("refuses changes that do not fit and stores nothing")
    @Tag("testcase:AUDIT-TC-0025:cYqPQWcJ")
    @Tag("testcase:WORKSPACE-TC-0105:YIBk-EUZ")
    @Tag("testcase:WORKSPACE-TC-0106:H_6U4rmQ")
    @Tag("testcase:WORKSPACE-TC-0108:TPjfpHuK")
    @Tag("testcase:WORKSPACE-TC-0110:HLRLA_hL")
    void shouldStoreNothingWhenChangeIsRefused() {
        // Arrange
        String first = this.organization("level-1", null);
        String second = this.organization("level-2", first);
        String fourth = this.organization("level-4", this.organization("level-3", second));
        String fifth = this.organization("level-5", fourth);
        String archived = this.organization("closed", null);
        this.archive(archived);
        String unknown = UUID.randomUUID().toString();
        JsonNode before = data(this.get("/organizations"));
        var stored = this.stored();

        // Act
        List<Integer> conflicts = List.of(
            status(this.move(first, first)),
            status(this.move(first, fifth)),
            status(this.move(DEFAULT_ID, fifth)),
            status(this.create("level-6", "Level 6", fifth)),
            status(this.move(first, archived)),
            status(this.create("child", "Child", archived)),
            status(this.create("closed", "Another", null))
        );
        List<Integer> invalid = List.of(
            status(this.create("child", "Child", unknown)),
            status(this.move(first, unknown)),
            status(this.create("child", " ", null)),
            status(this.rename(first, "")),
            status(this.create("two words", "Child", null))
        );
        List<Integer> missing = List.of(
            status(this.get("/organizations/" + unknown)),
            status(this.rename(unknown, "Name")),
            status(this.move(unknown, null)),
            status(this.archive(unknown)),
            status(this.restore(unknown)),
            status(this.get("/organizations/" + unknown + "/history"))
        );

        // Assert
        assertThat(conflicts).containsOnly(409);
        assertThat(invalid).containsOnly(400);
        assertThat(missing).containsOnly(404);
        assertThat(data(this.get("/organizations"))).isEqualTo(before);
        assertThat(this.stored()).isEqualTo(stored);
    }

    /**
     * Verifies when an Organization can be archived and what it accepts afterwards.
     *
     * Given: a parent with an active child, and the default Organization.
     * Expect: neither can be archived until the child is archived; then both refuse a new name, a move and a child, the
     * child cannot be restored before its parent, and restoring makes them changeable again.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("requirement:WORKSPACE-AC-0008")
    @DisplayName("archives and restores Organizations from the bottom up")
    @Tag("testcase:WORKSPACE-TC-0116:yjdAYO-V")
    @Tag("testcase:WORKSPACE-TC-0117:mguQi3Ag")
    @Tag("testcase:WORKSPACE-TC-0122:UVbwtngv")
    void shouldGuardArchiveStateWhenRelativesDiffer() {
        // Arrange
        String parent = this.organization("parent", null);
        String child = this.organization("child", parent);

        // Act + Assert
        assertThat(status(this.archive(DEFAULT_ID))).isEqualTo(409);
        assertThat(status(this.archive(parent))).isEqualTo(409);
        assertThat(data(this.archive(child)).path("status").asString()).isEqualTo("ARCHIVED");
        JsonNode archived = data(this.archive(parent));
        assertThat(archived.path("archivedAt").isNull()).isFalse();
        assertThat(data(this.archive(parent))).isEqualTo(archived);

        assertThat(status(this.rename(parent, "New name"))).isEqualTo(409);
        assertThat(status(this.move(parent, null))).isEqualTo(409);
        assertThat(status(this.create("late", "Late", parent))).isEqualTo(409);
        assertThat(status(this.restore(child))).isEqualTo(409);

        assertThat(data(this.restore(parent)).path("status").asString()).isEqualTo("ACTIVE");
        assertThat(status(this.restore(child))).isEqualTo(200);
        assertThat(status(this.restore(child))).isEqualTo(200);
        assertThat(status(this.rename(child, "New name"))).isEqualTo(200);
    }

    /**
     * Verifies the history of an Organization.
     *
     * Given: an Organization with a child that is created, renamed, moved twice, archived and restored, repeated
     * requests for its current state, a refused request, and a child that is archived.
     * Expect: one event for each effective change, newest first and page by page, with only the changed values and the
     * User who made it, and nothing about the child, whose own history starts
     * with its parent and does not mention the moves.
     */
    @Test
    @Tag("requirement:AUDIT-FR-0015")
    @Tag("requirement:WORKSPACE-AC-0007")
    @DisplayName("records each effective change of an Organization once")
    @Tag("testcase:AUDIT-TC-0022:U5Aw1TP7")
    @Tag("testcase:AUDIT-TC-0023:wZ3bVhxV")
    @Tag("testcase:AUDIT-TC-0024:jMd7aYEX")
    @Tag("testcase:AUDIT-TC-0025:cYqPQWcJ")
    @Tag("testcase:AUDIT-TC-0028:aGHb9wXO")
    @Tag("testcase:WORKSPACE-TC-0113:ke2ZwdQc")
    void shouldRecordOneEventWhenOrganizationChanges() {
        // Arrange
        String group = this.organization("group", null);
        String id = this.organization("acme", null);
        String child = this.organization("child", id);
        String longest = "ệあ🚀".repeat(66) + "ệあ";

        // Act
        this.rename(id, longest);
        this.rename(id, longest);
        this.move(id, group);
        this.move(id, group);
        this.move(id, child);
        this.move(id, null);
        this.archive(child);
        this.archive(id);
        this.archive(id);
        this.restore(id);

        // Assert
        ResponseEntity<String> history = this.get("/organizations/" + id + "/history");
        assertThat(total(history)).isEqualTo(6);
        JsonNode events = data(history);
        assertThat(events.findValuesAsString("operation")).containsExactly(
            "UPDATE",
            "UPDATE",
            "UPDATE",
            "UPDATE",
            "UPDATE",
            "CREATE"
        );
        assertThat(events.path(0).path("changes").toString()).isEqualTo(
            JSON.readTree(
                "[{\"field\":\"status\",\"before\":\"ARCHIVED\",\"after\":\"ACTIVE\",\"sensitive\":false}]"
            ).toString()
        );
        assertChange(events.path(1), "status", "ACTIVE", "ARCHIVED");
        assertChange(events.path(2), "parentId", group, null);
        assertChange(events.path(3), "parentId", null, group);
        assertChange(events.path(4), "name", "Name of acme", longest);
        assertThat(events.path(5).path("changes").findValuesAsString("field")).contains("key", "name");
        assertThat(events.findValuesAsString("username")).containsOnly("system").hasSize(6);

        JsonNode childEvents = data(this.get("/organizations/" + child + "/history"));
        assertThat(childEvents.findValuesAsString("operation")).containsExactly("UPDATE", "CREATE");
        assertThat(childEvents.path(1).path("changes").findValuesAsString("field")).contains("parentId");
        assertThat(childEvents.path(1).toString()).contains(id);

        JsonNode secondPage = data(this.get("/organizations/" + id + "/history?page=2&pageSize=4"));
        assertThat(secondPage).hasSize(2);
        assertThat(secondPage.path(0)).isEqualTo(events.path(4));
    }

    /**
     * Verifies that events of the same time cannot change places between two pages.
     *
     * Given: an Organization with five events that all have the same time.
     * Expect: reading them one by one shows each exactly once, in the order of one page with all of them.
     */
    @Test
    @Tag("requirement:AUDIT-FR-0015")
    @DisplayName("keeps one order for events of the same time over all pages")
    @Tag("testcase:AUDIT-TC-0021:GBwHmaqk")
    void shouldKeepOrderWhenEventsHaveSameTime() {
        // Arrange
        String id = this.organization("acme", null);
        for (String name : List.of("One", "Two", "Three", "Four")) {
            this.rename(id, name);
        }
        this.jdbc.update("update audit_logs set occurred_at = (select min(occurred_at) from audit_logs)");
        String history = "/organizations/" + id + "/history";

        // Act
        List<JsonNode> paged = IntStream.rangeClosed(1, 5)
            .mapToObj(page -> data(this.get(history + "?page=" + page + "&pageSize=1")).path(0))
            .toList();

        // Assert
        List<JsonNode> all = data(this.get(history)).valueStream().toList();
        assertThat(all).hasSize(5).doesNotHaveDuplicates();
        assertThat(paged).containsExactlyElementsOf(all);
    }

    /**
     * Verifies that a request stores and reports only the normalized name.
     *
     * Given: an Organization created with separate accent marks and two spaces.
     * Expect: every read shows the composed name, the same entry changes nothing and an invisible character is refused.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("stores only the normalized name of a request")
    @Tag("testcase:WORKSPACE-TC-0204:ygSvRAR1")
    void shouldStoreNormalizedNameWhenRequestEntersItOtherwise() {
        // Arrange
        String entered = "Vie\\u0323\\u0302t  Nam";
        String composed = "Vi\u1EC7t Nam";

        // Act
        JsonNode created = data(this.create("acme", entered, null));
        String id = created.path("id").asString();
        int again = status(this.rename(id, entered));
        int refused = status(this.rename(id, "Vi\\u1EC7t\\u200BNam"));

        // Assert
        assertThat(created.path("name").asString()).isEqualTo(composed);
        assertThat(
            data(this.get("/organizations/" + id))
                .path("name")
                .asString()
        ).isEqualTo(composed);
        assertThat(data(this.get("/organizations")).findValuesAsString("name")).contains(composed);
        assertThat(again).isEqualTo(200);
        assertThat(refused).isEqualTo(400);
        ResponseEntity<String> history = this.get("/organizations/" + id + "/history");
        assertThat(total(history)).isEqualTo(1);
        assertThat(data(history).path(0).path("changes").toString()).contains(composed);
    }

    /**
     * Verifies that names whose characters take many code points fit the limit end to end.
     *
     * Given: a name of 200 family emoji and one of 200 letters that each carry four marks.
     * Expect: both are stored and read back unchanged, also in the history.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:GENERAL-FR-0006")
    @DisplayName("stores names of 200 characters made of many code points")
    @Tag("testcase:WORKSPACE-TC-0214:d2md6KaH")
    void shouldStoreNameWhenCharactersTakeManyCodePoints() {
        // Arrange
        List<String> names = List.of(
            "\uD83D\uDC69\u200D\uD83D\uDC69\u200D\uD83D\uDC67".repeat(200),
            "x\u0300\u0301\u0302\u0303".repeat(200)
        );

        // Act + Assert
        for (int i = 0; i < names.size(); i++) {
            JsonNode created = data(this.create("long" + i, names.get(i), null));
            String path = "/organizations/" + created.path("id").asString();
            assertThat(data(this.get(path)).path("name").asString()).isEqualTo(names.get(i));
            assertThat(data(this.get("/organizations")).findValuesAsString("name")).contains(names.get(i));
            assertThat(data(this.get(path + "/history")).toString()).contains(names.get(i));
        }
    }

    /**
     * Verifies that a request cannot store a name that would appear empty.
     *
     * Given: an Organization and a name of only a zero-width space.
     * Expect: creation and renaming are refused as invalid input, and nothing is stored or changed.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses a request with a name that would appear empty")
    @Tag("testcase:WORKSPACE-TC-0192:KeX61HtW")
    void shouldChangeNothingWhenNameWouldAppearEmpty() {
        // Arrange
        String id = this.organization("acme", null);
        JsonNode before = data(this.get("/organizations"));
        var stored = this.stored();
        String access = "select (select count(*) from roles) + (select count(*) from statements)";
        Long rules = this.jdbc.queryForObject(access, Long.class);

        // Act
        List<Integer> refused = List.of(
            status(this.create("group", "\\u200B", null)),
            status(this.rename(id, "\\u200B"))
        );

        // Assert
        assertThat(refused).containsOnly(400);
        assertThat(data(this.get("/organizations"))).isEqualTo(before);
        assertThat(this.stored()).isEqualTo(stored);
        assertThat(this.jdbc.queryForObject(access, Long.class)).isEqualTo(rules);
    }

    /**
     * Verifies that only the current children hold an Organization active.
     *
     * Given: a parent whose only active child is moved to the top.
     * Expect: the parent can be archived only after the move.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("requirement:WORKSPACE-AC-0008")
    @DisplayName("archives an Organization whose last active child was moved away")
    @Tag("testcase:WORKSPACE-TC-0180:REH4aJ5f")
    void shouldArchiveWhenLastActiveChildWasMovedAway() {
        // Arrange
        String parent = this.organization("parent", null);
        String child = this.organization("child", parent);
        int before = status(this.archive(parent));
        assertThat(status(this.move(child, null))).isEqualTo(200);

        // Act
        ResponseEntity<String> archived = this.archive(parent);

        // Assert
        assertThat(before).isEqualTo(409);
        assertThat(status(archived)).isEqualTo(200);
        assertThat(data(archived).path("status").asString()).isEqualTo("ARCHIVED");
    }

    /**
     * Verifies that archiving an Organization does not freeze the access rules of the Instance.
     *
     * Given: an archived Organization.
     * Expect: a rule of the Instance that applies to it can be created and deleted.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @DisplayName("creates and deletes a rule of the Instance for an archived Organization")
    @Tag("testcase:WORKSPACE-TC-0189:OwyZW3XQ")
    void shouldChangeInstanceRuleWhenItNamesArchivedOrganization() {
        // Arrange
        String id = this.organization("closed", null);
        this.archive(id);

        // Act
        UUID rule = this.api()
            .statements()
            .create(statement("allow", "request", "GET", "/tickets", "return true;").inOrganization(id));
        ResponseEntity<String> deleted = this.send(HttpMethod.DELETE, "/statements/" + rule, null);

        // Assert
        assertThat(status(deleted)).as(deleted.getBody()).isEqualTo(200);
        assertThat(status(this.send(HttpMethod.DELETE, "/statements/" + rule, null))).isEqualTo(404);
    }

    /**
     * Verifies that a Deny rules over the wide rights of a manager on each Organization route.
     *
     * Given: a Request Deny for all Organization routes.
     * Expect: every read, change and the history answer 403 without data, and nothing is stored.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0006")
    @Tag("requirement:AUDIT-FR-0015")
    @DisplayName("refuses every Organization action without permission")
    @Tag("testcase:AUDIT-TC-0028:aGHb9wXO")
    void shouldRefuseEveryActionWhenRequestIsDenied() {
        // Arrange
        String id = this.organization("acme", null);
        this.grant("deny", "request", "*", "/organizations(/.*)?", "return true;");
        var stored = this.stored();

        // Act
        List<ResponseEntity<String>> refused = List.of(
            this.get("/organizations"),
            this.get("/organizations/" + id),
            this.get("/organizations/" + id + "/history"),
            this.create("new", "New", null),
            this.rename(id, "New"),
            this.move(id, DEFAULT_ID),
            this.archive(id),
            this.restore(id)
        );

        // Assert
        assertThat(refused).allSatisfy(response -> {
            assertThat(status(response)).isEqualTo(403);
            assertThat(response.getBody()).doesNotContain("Name of acme", "totalItems");
        });
        assertThat(this.stored()).isEqualTo(stored);
    }

    /**
     * Verifies that Organization management grants nobody a permission.
     *
     * Given: a second Organization, and a User whose access rules allow nothing.
     * Expect: every Organization route and work in the second Organization answer 403.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0006")
    @DisplayName("gives a User without access rules nothing")
    @Tag("testcase:WORKSPACE-TC-0144:QiR7aXNP")
    void shouldRefuseEverythingWhenUserHasNoAccessRules() {
        // Arrange
        String id = this.organization("acme", null);
        this.jdbc.update("delete from subject_statement_bindings where subject_id = ?", this.systemUserId());
        this.jdbc.update("delete from subject_role_bindings");

        // Act
        List<ResponseEntity<String>> answers = List.of(
            this.get("/organizations"),
            this.get("/organizations/" + id),
            this.get("/organizations/" + id + "/history"),
            this.create("new", "New", null),
            this.rename(id, "New"),
            this.move(id, null),
            this.archive(id),
            this.restore(id),
            this.get(in("/tickets", id)),
            this.createTicket(id, UUID.randomUUID().toString(), "New", "{}")
        );

        // Assert
        assertThat(answers).allSatisfy(answer -> assertThat(status(answer)).isEqualTo(403));
    }

    private static void assertChange(JsonNode event, String field, @Nullable Object before, @Nullable Object after) {
        JsonNode change = event.path("changes");
        assertThat(change).hasSize(1);
        assertThat(change.path(0).path("field").asString()).isEqualTo(field);
        assertThat(change.path(0).path("before")).isEqualTo(JSON.valueToTree(before));
        assertThat(change.path(0).path("after")).isEqualTo(JSON.valueToTree(after));
    }
}
