package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationContext;

/// What happens to representations when a membership, a participation or a person changes, and who may record them.
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
@Tag("requirement:USER-BR-0008")
class ProjectRepresentationLifecycleIntegrationTest extends ProjectRepresentationApiTestSupport {

    ProjectRepresentationLifecycleIntegrationTest(ApplicationContext context) {
        super(context);
    }

    @ParameterizedTest
    @CsvSource({
        "-100,,-100,0,-100,0",
        "-100,200,-100,80,-100,80",
        "-100,-50,-80,,-80,-50",
        "-100,-50,-100,0,-100,-50",
        "-100,-50,-130,,-100,-50",
        "16,,-100,16,16,16",
        "16,,-100,15,,",
    })
    @Tag("requirement:USER-AC-0021")
    @Tag("testcase:PEOPLE-TC-0186:LpKPTIha")
    @DisplayName("keeps the days that a changed membership leaves")
    void shouldCutWithTheMembership(
        int start,
        @Nullable Integer end,
        int memberStart,
        @Nullable Integer memberEnd,
        @Nullable Integer leftStart,
        @Nullable Integer leftEnd
    ) {
        UUID person = this.projectMember(day(-100), null);
        ok(this.represent(person, this.organization.id(), day(start), optional(end)));

        ok(
            this.changeMembership(
                this.shared.administrator(),
                person,
                this.membershipOf(person),
                day(memberStart),
                optional(memberEnd)
            )
        );

        if (leftStart == null) {
            assertThat(this.representations(person)).isEmpty();
        } else {
            assertThat(this.representations(person)).containsExactly(
                stored("first", day(leftStart), optional(leftEnd))
            );
        }
    }

    @ParameterizedTest
    @CsvSource({ "-100,-50,-49,", "0,,-100,-1" })
    @Tag("testcase:PEOPLE-TC-0187:NQM8jvvh")
    @DisplayName("refuses a change of a membership that leaves a started representation without a day")
    void shouldKeepStartedRepresentations(
        int start,
        @Nullable Integer end,
        int memberStart,
        @Nullable Integer memberEnd
    ) {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(day(-100), null);
        ok(this.represent(person, this.organization.id(), day(-100), null));
        ok(this.represent(person, this.otherOrganization.id(), day(start), optional(end)));
        List<@Nullable String> before = this.everything();

        Answer changed = this.changeMembership(
            this.shared.administrator(),
            person,
            this.membershipOf(person),
            day(memberStart),
            optional(memberEnd)
        );

        status(changed, 409);
        assertThat(this.everything()).isEqualTo(before);
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0188:2USIN3Dp")
    @DisplayName("removes the representations of a removed membership and leaves the others")
    void shouldRemoveWithTheMembership() {
        UUID person = this.projectMember(day(-10), day(10));
        ok(this.represent(person, this.organization.id(), day(-10), day(10)));
        Answer upcoming = ok(this.addMembership(person, day(20), null));
        ok(this.represent(person, this.organization.id(), day(25), null));

        ok(this.removeMembership(person, upcoming.id()));

        assertThat(this.representations(person)).containsExactly(stored("first", day(-10), day(10)));
    }

    @ParameterizedTest
    @ValueSource(strings = { "contributorLeaves", "ownerRemoves", "ownerLeaves", "leaveArchived" })
    @Tag("requirement:USER-AC-0022")
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:PEOPLE-TC-0189:z31H88N5")
    @DisplayName("ends only the representations of the Organization that stops taking part")
    void shouldEndWithTheParticipation(String way) {
        this.join(this.otherOrganization, way.equals("ownerLeaves") ? "OWNER" : "CONTRIBUTOR");
        UUID person = this.projectMember(day(-100), null);
        ok(this.represent(person, this.organization.id(), day(-100), null));
        ok(this.represent(person, this.otherOrganization.id(), day(-60), day(-30)));
        ok(this.represent(person, this.otherOrganization.id(), day(-10), null));
        UUID later = this.projectMember(day(-100), null);
        ok(this.represent(later, this.otherOrganization.id(), day(10), null));
        List<@Nullable String> memberships = this.memberships();
        List<@Nullable String> rules = this.stored();
        if (way.equals("leaveArchived")) {
            this.jdbc.update("update projects set archived_at = now() where id = ?", this.shared.id());
        }

        ok(
            way.equals("ownerRemoves")
                ? this.end(this.organization.administrator(), this.organization, this.otherOrganization.id())
                : this.end(this.otherOrganization.administrator(), this.otherOrganization, this.otherOrganization.id())
        );

        assertThat(this.representations(person)).containsExactly(
            stored("first", day(-100), null),
            stored("second", day(-60), day(-30)),
            stored("second", day(-10), TODAY)
        );
        assertThat(this.representations(later)).isEmpty();
        assertThat(this.memberships()).isEqualTo(memberships);
        assertThat(this.stored()).isEqualTo(rules);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:PEOPLE-TC-0190:0x5Qk0Al")
    @DisplayName("keeps the representations of an Organization whose role changes")
    void shouldKeepThroughRoleChanges() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(TODAY, null);
        ok(this.represent(person, this.otherOrganization.id(), TODAY, null));
        List<String> before = this.representations(person);

        this.join(this.otherOrganization, "OWNER");
        List<String> asOwner = this.representations(person);
        ok(this.giveUp(this.otherOrganization.administrator(), this.otherOrganization, "contributor"));

        assertThat(asOwner).isEqualTo(before);
        assertThat(this.representations(person)).isEqualTo(before);
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0191:0yHi7rzR")
    @DisplayName("restores nothing when an Organization takes part again")
    void shouldNotRestore() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(day(-10), null);
        ok(this.represent(person, this.otherOrganization.id(), day(-10), null));
        UUID later = this.projectMember(day(-10), null);
        ok(this.represent(later, this.otherOrganization.id(), day(5), null));
        ok(this.end(this.otherOrganization.administrator(), this.otherOrganization, this.otherOrganization.id()));

        this.join(this.otherOrganization, "CONTRIBUTOR");

        assertThat(this.representations(person)).containsExactly(stored("second", day(-10), TODAY));
        assertThat(this.representations(later)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = { "P30D", "P0D" })
    @Tag("requirement:USER-BR-0007")
    @Tag("testcase:PEOPLE-TC-0192:cuL6yLeq")
    @DisplayName("ends and removes the representations of a deleted person")
    void shouldFollowDeletion(String retention) {
        UUID person = this.projectMember(day(-100), null);
        ok(this.represent(person, this.organization.id(), day(-90), day(-60)));
        ok(this.represent(person, this.organization.id(), day(-30), null));
        ok(
            this.call(
                this.sibling.administrator(),
                "POST",
                this.sibling.at("project-members/" + person + "/memberships"),
                Map.of("startDate", day(-30).toString())
            )
        );
        ok(this.represent(this.sibling.administrator(), this.sibling, person, this.organization.id(), day(-20), null));
        ok(
            this.represent(
                this.sibling.administrator(),
                this.sibling,
                person,
                this.organization.id(),
                day(-30),
                day(-25)
            )
        );
        this.jdbc.update("update projects set archived_at = now() where id = ?", this.sibling.id());
        UUID upcoming = this.projectMember(day(-10), null);
        ok(this.represent(upcoming, this.organization.id(), day(10), null));
        if (retention.equals("P0D")) {
            ok(
                this.call(
                    this.operator,
                    "PATCH",
                    "/api/v0/configuration",
                    Map.of("retention", Map.of("user", retention))
                )
            );
        }

        ok(this.call(this.operator, "DELETE", "/api/v0/users/" + person, null));
        ok(this.call(this.operator, "DELETE", "/api/v0/users/" + upcoming, null));

        assertThat(this.representations(person)).containsExactlyInAnyOrder(
            stored("first", day(-90), day(-60)),
            stored("first", day(-30), TODAY),
            stored("first", day(-30), day(-25)),
            stored("first", day(-20), TODAY)
        );
        assertThat(this.representations(upcoming)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = { "add", "membership", "participation", "deletion" })
    @Tag("testcase:PEOPLE-TC-0193:nnAbk6nj")
    @DisplayName("never leaves a representation that breaks a rule when two changes meet")
    void shouldKeepRulesUnderConcurrency(String other) {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        for (int round = 0; round < 3; round++) {
            if (!this.roles().containsKey("second")) {
                this.join(this.otherOrganization, "CONTRIBUTOR");
            }
            UUID person = this.projectMember(day(-10), null);
            UUID membership = this.membershipOf(person);

            var added = CompletableFuture.supplyAsync(() ->
                this.represent(person, this.otherOrganization.id(), TODAY, null)
            );
            var second = CompletableFuture.supplyAsync(
                () ->
                    switch (other) {
                        case "add" -> this.represent(person, this.otherOrganization.id(), TODAY, null);
                        case "membership" -> this.changeMembership(
                            this.shared.administrator(),
                            person,
                            membership,
                            day(-10),
                            TODAY
                        );
                        case "participation" -> this.end(
                            this.otherOrganization.administrator(),
                            this.otherOrganization,
                            this.otherOrganization.id()
                        );
                        default -> this.call(this.operator, "DELETE", "/api/v0/users/" + person, null);
                    }
            );

            int first = added.join().status();
            int later = second.join().status();

            if (other.equals("add")) {
                assertThat(List.of(first, later)).containsExactlyInAnyOrder(200, 409);
                assertThat(this.representations(person)).containsExactly(stored("second", TODAY, null));
                assertThat(this.representationHistory(person)).hasSize(1);
                continue;
            }

            assertThat(later).isEqualTo(200);
            // Added first, it is stored and then cut by the other change. Added later, it is refused.
            assertThat(first).isIn(200, other.equals("deletion") ? 404 : 409);
            if (first == 200) {
                assertThat(this.representations(person)).containsExactly(stored("second", TODAY, TODAY));
                assertThat(this.representationHistory(person)).hasSize(2);
            } else {
                assertThat(this.representations(person)).isEmpty();
                assertThat(this.representationHistory(person)).isEmpty();
            }
        }
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @DisplayName("succeeds twice when a person is deleted while their Organization leaves")
    void shouldSerializeDeletionAndLeaving() {
        for (int round = 0; round < 5; round++) {
            this.join(this.otherOrganization, "CONTRIBUTOR");
            UUID person = this.projectMember(day(-10), null);
            ok(this.represent(person, this.otherOrganization.id(), day(-10), null));

            var deleted = CompletableFuture.supplyAsync(() ->
                this.call(this.operator, "DELETE", "/api/v0/users/" + person, null)
            );
            var left = CompletableFuture.supplyAsync(() ->
                this.end(this.otherOrganization.administrator(), this.otherOrganization, this.otherOrganization.id())
            );

            status(deleted.join(), 200);
            status(left.join(), 200);
            assertThat(this.representations(person)).containsExactly(stored("second", day(-10), TODAY));
        }
    }

    @ParameterizedTest
    @ValueSource(strings = { "project", "organization" })
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("testcase:PEOPLE-TC-0194:daKhHgZ8")
    @DisplayName("stores no representation after an archiving was confirmed")
    void shouldWaitForArchiving(String archived) throws Exception {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(TODAY, null);
        Runnable change = archived.equals("project")
            ? this::archiveProjectInTransaction
            : () -> this.archiveInTransaction(this.otherOrganization);

        Answer answer = this.whileOpen(change, () -> this.represent(person, this.otherOrganization.id(), TODAY, null));

        assertThat(answer.status()).isIn(403, 409);
        assertThat(this.representations(person)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = { "view", "memberships", "representations" })
    @Tag("requirement:USER-FR-0013")
    @Tag("testcase:PEOPLE-TC-0195:7tiF-CKF")
    @DisplayName("allows with each permission only its own operations")
    void shouldSeparatePermissions(String permission) {
        UUID person = this.projectMember(day(-10), day(10));
        UUID later = ok(this.addMembership(person, day(20), null)).id();
        UUID record = ok(this.represent(person, this.organization.id(), day(-10), day(-5))).id();
        UUID upcoming = ok(this.represent(person, this.organization.id(), day(5), day(8))).id();
        UUID membership = this.membershipOf(person);
        String resource = "/api/v0/project-members/[^/]+";
        List<String[]> operations = permission.equals("view")
            ? List.of(new String[] { "GET", "/api/v0/project-members" }, new String[] { "GET", resource })
            : List.of(
                  new String[] { "POST", resource + "/" + permission },
                  new String[] { "PATCH", resource + "/" + permission + "/[^/]+" },
                  new String[] { "DELETE", resource + "/" + permission + "/[^/]+" }
              );
        UUID user = this.userWith(operations);
        String base = "project-members/" + person;

        List<Integer> view = List.of(
            this.get(user, this.shared.at("project-members")).status(),
            this.get(user, this.shared.at(base)).status()
        );
        List<@Nullable String> beforeMemberships = this.everything();
        List<Integer> memberships = List.of(
            this.call(user, "POST", this.shared.at(base + "/memberships"), days(day(-100), day(-50))).status(),
            this.changeMembership(user, person, membership, day(-10), day(12)).status(),
            this.call(user, "DELETE", this.shared.at(base + "/memberships/" + later), null).status()
        );
        List<@Nullable String> afterMemberships = this.everything();
        List<Integer> representations = List.of(
            this.represent(user, this.shared, person, this.organization.id(), day(-4), day(-3)).status(),
            this.call(
                user,
                "PATCH",
                this.shared.at(base + "/representations/" + record),
                Map.of("startDate", day(-10).toString(), "endDate", day(-6).toString(), "version", 0)
            ).status(),
            this.call(user, "DELETE", this.shared.at(base + "/representations/" + upcoming), null).status()
        );

        assertThat(view).containsOnly(permission.equals("view") ? 200 : 403);
        assertThat(memberships).containsOnly(permission.equals("memberships") ? 200 : 403);
        assertThat(representations).containsOnly(permission.equals("representations") ? 200 : 403);
        if (!permission.equals("memberships")) {
            assertThat(afterMemberships).isEqualTo(beforeMemberships);
        }
        if (!permission.equals("representations")) {
            assertThat(this.everything()).isEqualTo(afterMemberships);
        }
    }

    @Test
    @Tag("requirement:USER-FR-0013")
    @Tag("testcase:PEOPLE-TC-0196:ga-3fFAb")
    @DisplayName("ends representations with a membership that somebody without their permission ends")
    void shouldFollowMembershipWithoutRepresentationPermission() {
        UUID person = this.projectMember(day(-10), null);
        ok(this.represent(person, this.organization.id(), day(-10), null));
        UUID user = this.userWith(
            List.<String[]>of(new String[] { "PATCH", "/api/v0/project-members/[^/]+/memberships/[^/]+" })
        );

        ok(this.changeMembership(user, person, this.membershipOf(person), day(-10), TODAY));

        assertThat(this.representations(person)).containsExactly(stored("first", day(-10), TODAY));
    }

    @Test
    @Tag("requirement:USER-FR-0013")
    @Tag("requirement:AUTHORIZATION-FR-0019")
    @Tag("testcase:PEOPLE-TC-0197:u8rhwlb6")
    @DisplayName("lets a Project Administrator record representations in their Project only")
    void shouldKeepAdministratorsInTheirProject() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(TODAY, null);

        ok(this.represent(person, this.organization.id(), TODAY, null));
        for (UUID outsider : List.of(
            this.sibling.administrator(),
            this.organization.administrator(),
            this.otherOrganization.administrator()
        )) {
            status(this.get(outsider, this.shared.at("project-members/" + person)), 403);
            status(this.represent(outsider, this.shared, person, this.otherOrganization.id(), TODAY, null), 403);
        }

        assertThat(this.representations(person)).hasSize(1);
    }

    @Test
    @Tag("requirement:USER-FR-0013")
    @Tag("testcase:PEOPLE-TC-0198:0vMngyhl")
    @DisplayName("reads a representation of another person or Project as unknown")
    void shouldKeepRepresentationsWithTheirOwner() {
        UUID person = this.projectMember(TODAY, null);
        UUID record = ok(this.represent(person, this.organization.id(), day(0), null)).id();
        UUID other = this.projectMember(TODAY, null);
        ok(
            this.call(
                this.sibling.administrator(),
                "POST",
                this.sibling.at("project-members/" + person + "/memberships"),
                Map.of("startDate", TODAY.toString())
            )
        );
        ok(this.grantAdministrator(this.sibling, this.shared.administrator()));
        List<@Nullable String> before = this.everything();
        Map<String, Object> change = Map.of("startDate", TODAY.toString(), "endDate", TODAY.toString(), "version", 0);

        for (String path : List.of(
            this.shared.at("project-members/" + other + "/representations/" + record),
            this.sibling.at("project-members/" + person + "/representations/" + record)
        )) {
            status(this.call(this.shared.administrator(), "PATCH", path, change), 404);
            status(this.call(this.shared.administrator(), "DELETE", path, null), 404);
        }

        assertThat(this.everything()).isEqualTo(before);
    }

    @Test
    @Tag("requirement:USER-FR-0013")
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:PEOPLE-TC-0199:0TbWhIWe")
    @DisplayName("names to a viewer of members the Organizations that take part or are named, and no other")
    void shouldNameOnlyTheOrganizationsOfTheProject() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(TODAY, null);
        ok(this.represent(person, this.otherOrganization.id(), TODAY, null));
        ok(this.end(this.otherOrganization.administrator(), this.otherOrganization, this.otherOrganization.id()));
        this.invite(this.organization("invited"), "CONTRIBUTOR");

        Answer read = ok(this.readMember(person));
        Answer refused = this.get(this.organization.administrator(), this.shared.at("project-members/" + person));

        assertThat(
            read
                .data()
                .path("organizations")
                .valueStream()
                .map(item -> item.path("key").asString() + " " + item.path("participating").asBoolean())
        ).containsExactly("first true", "second false");
        status(refused, 403);
        assertThat(refused.json().toString()).doesNotContain("second");
    }

    @ParameterizedTest
    @ValueSource(strings = { "change", "remove", "membership", "participation", "deletion" })
    @Tag("requirement:USER-FR-0013")
    @Tag("requirement:AUDIT-FR-0004")
    @Tag("testcase:PEOPLE-TC-0200:sTCL3iWc")
    @DisplayName("records each representation that changes in the history of its person")
    void shouldAuditEachChange(String change) {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(day(-10), null);
        UUID current = ok(this.represent(person, this.otherOrganization.id(), day(-10), day(10))).id();
        UUID upcoming = ok(this.represent(person, this.otherOrganization.id(), day(20), null)).id();
        UUID another = this.projectMember(day(-10), null);
        ok(this.represent(another, this.otherOrganization.id(), day(-10), day(10)));
        ok(this.represent(another, this.otherOrganization.id(), day(20), null));
        int before = this.representationHistory(person).size();
        int beforeAnother = this.representationHistory(another).size();
        assertThat(before).isEqualTo(2);
        assertThat(this.representationActors(person)).containsOnly(this.shared.administrator().toString());

        switch (change) {
            case "change" -> ok(this.changeRepresentation(person, current, day(-10), day(5)));
            case "remove" -> ok(this.removeRepresentation(person, upcoming));
            case "membership" -> ok(
                this.changeMembership(this.shared.administrator(), person, this.membershipOf(person), day(-10), TODAY)
            );
            case "participation" -> ok(
                this.end(this.otherOrganization.administrator(), this.otherOrganization, this.otherOrganization.id())
            );
            default -> ok(this.call(this.operator, "DELETE", "/api/v0/users/" + person, null));
        }

        String cut = changed(day(-10), day(10), TODAY);
        String removed = "representation.second: " + day(20) + " to no end > none";
        List<String> expected = switch (change) {
            case "change" -> List.of(changed(day(-10), day(10), day(5)));
            case "remove" -> List.of(removed);
            default -> List.of(cut, removed);
        };
        UUID manager = switch (change) {
            case "participation" -> this.otherOrganization.administrator();
            case "deletion" -> this.operator;
            default -> this.shared.administrator();
        };
        int events = expected.size();
        assertThat(this.representationHistory(person))
            .hasSize(before + events)
            .allMatch(entry -> entry.contains("representation.second") && entry.contains(this.shared.id().toString()));
        assertThat(
            this.representationChanges(person).subList(before, before + events)
        ).containsExactlyInAnyOrderElementsOf(expected);
        assertThat(this.representationActors(person).subList(before, before + events)).containsOnly(manager.toString());
        if (change.equals("participation")) {
            assertThat(
                this.representationChanges(another).subList(beforeAnother, beforeAnother + 2)
            ).containsExactlyInAnyOrder(cut, removed);
            assertThat(this.representationActors(another).subList(beforeAnother, beforeAnother + 2)).containsOnly(
                manager.toString()
            );
        } else {
            assertThat(this.representationHistory(another)).hasSize(beforeAnother);
        }
    }

    /// Describes a representation in "second" whose last day moved.
    private static String changed(LocalDate start, LocalDate end, LocalDate newEnd) {
        return "representation.second: " + start + " to " + end + " > " + start + " to " + newEnd;
    }

    /// Returns what each change of a representation in the history of a person did, the oldest first.
    private List<String> representationChanges(UUID person) {
        return this.jdbc
            .queryForList(
                """
                select (c ->> 'field') || ': ' || coalesce(c ->> 'before', 'none') || ' > ' || coalesce(c ->> 'after', 'none')
                from audit_logs a cross join lateral jsonb_array_elements(a.changes_json::jsonb) c
                where a.entity_type = 'user' and a.entity_id = ? and c ->> 'field' like 'representation.%'
                order by a.occurred_at
                """,
                String.class,
                person.toString()
            )
            .stream()
            .map(Objects::requireNonNull)
            .toList();
    }

    /// Returns who made each change of a representation in the history of a person, the oldest first.
    private List<String> representationActors(UUID person) {
        return this.jdbc
            .queryForList(
                """
                select actor_id::text from audit_logs
                where entity_type = 'user' and entity_id = ? and changes_json like '%representation.%'
                order by occurred_at
                """,
                String.class,
                person.toString()
            )
            .stream()
            .map(Objects::requireNonNull)
            .toList();
    }

    @ParameterizedTest
    @ValueSource(strings = { "end", "membership", "participation", "deletion" })
    @Tag("requirement:USER-FR-0013")
    @Tag("requirement:AUDIT-AC-0001")
    @Tag("testcase:PEOPLE-TC-0201:H3FHWl9S")
    @DisplayName("stores nothing when the audit of a representation fails")
    void shouldFailTogetherWithTheAudit(String change) {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(day(-10), null);
        UUID record = ok(this.represent(person, this.otherOrganization.id(), day(-10), null)).id();
        List<@Nullable String> before = this.everything();
        Map<String, String> roles = this.roles();
        this.jdbc.execute(
            """
            create or replace function refuse_representation_audit() returns trigger language plpgsql as
            $$ begin raise exception 'audit refused'; end $$
            """
        );
        this.jdbc.execute(
            """
            create trigger refuse_representation_audit before insert on audit_logs for each row
            when (new.changes_json like '%representation.%') execute function refuse_representation_audit()
            """
        );
        try {
            Answer answer = switch (change) {
                case "end" -> this.changeRepresentation(person, record, day(-10), TODAY);
                case "membership" -> this.changeMembership(
                    this.shared.administrator(),
                    person,
                    this.membershipOf(person),
                    day(-10),
                    TODAY
                );
                case "participation" -> this.end(
                    this.otherOrganization.administrator(),
                    this.otherOrganization,
                    this.otherOrganization.id()
                );
                default -> this.call(this.operator, "DELETE", "/api/v0/users/" + person, null);
            };

            assertThat(answer.status()).isGreaterThanOrEqualTo(400);
        } finally {
            this.jdbc.execute("drop trigger refuse_representation_audit on audit_logs");
            this.jdbc.execute("drop function refuse_representation_audit()");
        }

        assertThat(this.everything()).isEqualTo(before);
        assertThat(this.roles()).isEqualTo(roles);
        assertThat(
            Objects.requireNonNull(
                this.jdbc.queryForObject("select status from users where id = ?", String.class, person)
            )
        ).isEqualTo("ACTIVE");
    }

    private @Nullable LocalDate optional(@Nullable Integer offset) {
        return offset == null ? null : day(offset);
    }

    private UUID membershipOf(UUID person) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select id from organization_affiliations where user_id = ? and project_id = ? and start_date <= ? " +
                    "order by start_date desc limit 1",
                UUID.class,
                person,
                this.shared.id(),
                TODAY
            )
        );
    }

    /// Creates somebody who may call only these operations in the shared Project.
    private UUID userWith(List<String[]> operations) {
        UUID by = this.shared.administrator();
        UUID[] statements = operations
            .stream()
            .flatMap(operation -> {
                String code = unique("own");
                return java.util.stream.Stream.of(
                    this.create(by, this.shared, "statements", request(code, "allow", operation[0], operation[1])),
                    this.create(
                        by,
                        this.shared,
                        "statements",
                        object(code + "-object", "allow", operation[0], operation[1], "true")
                    )
                );
            })
            .toArray(UUID[]::new);
        UUID role = this.role(this.shared, unique("role"), statements);
        UUID user = this.person();
        ok(this.grant(by, this.shared, user, role));
        return user;
    }

    private Answer grantAdministrator(Place place, UUID person) {
        UUID role = Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select id from roles where access_scope_id = ? and code = 'project-administrator'",
                UUID.class,
                place.id()
            )
        );
        return this.grant(place.administrator(), place, person, role);
    }
}
