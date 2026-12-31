package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import tools.jackson.databind.JsonNode;

/// Reads the directory of an Organization over the Organizations below it, through the real API.
///
/// "child" is below "first" and "grandchild" below "child". The viewer administers only what a test gives them.
@Tag("feature/access")
@Tag("feature/search")
@Tag("feature/tickets")
@Tag("feature/organizations")
@Tag("feature/people")
@Tag("requirement:WORKSPACE-BR-0006")
@Tag("requirement:WORKSPACE-FR-0008")
@Tag("requirement:WORKSPACE-FR-0009")
class OrganizationDirectoryApiIntegrationTest extends ProjectSharingApiTestSupport {

    private static final LocalDate TODAY = LocalDate.now(ZoneOffset.UTC);

    private Place child;
    private Place grandchild;
    private UUID viewer;

    OrganizationDirectoryApiIntegrationTest(ApplicationContext context) {
        super(context);
    }

    @BeforeEach
    void prepareHierarchy() {
        this.child = this.organization("child");
        this.grandchild = this.organization("grandchild");
        this.move(this.child, this.organization);
        this.move(this.grandchild, this.child);
        this.viewer = this.organization.administrator();
    }

    @Test
    @Tag("requirement:WORKSPACE-AC-0014")
    @Tag("testcase:PEOPLE-TC-0217:xQKlwelT")
    @DisplayName("lists each person once, with where each relationship comes from")
    void shouldListEachPersonOnce() {
        Place project = this.project(this.child, "childproject");
        UUID direct = this.person();
        UUID indirect = this.person();
        this.engage(this.grandchild, direct);
        Place rootProject = this.project(this.organization, "ownproject");
        UUID ownMember = this.person();
        UUID engaged = this.person();
        ok(this.member(rootProject, "project-members", ownMember));
        this.engage(this.organization, engaged);
        this.administer(rootProject);
        ok(this.member(this.organization, "organization-people", direct));
        ok(this.member(project, "project-members", indirect));
        this.administer(this.child);
        this.administer(this.grandchild);
        this.administer(project);

        JsonNode own = this.people("").data();
        JsonNode all = this.people("&includeDescendants=true").data();

        assertThat(ids(own)).contains(direct).doesNotContain(indirect);
        assertThat(ids(all)).contains(direct, indirect).doesNotHaveDuplicates();
        JsonNode first = entry(all, direct);
        assertThat(first.path("direct").asBoolean()).isTrue();
        assertThat(
            first
                .path("relationships")
                .valueStream()
                .map(item -> item.path("type").asString())
        ).containsExactlyInAnyOrder("MEMBERSHIP", "CONTRACTOR");
        assertThat(entry(all, engaged).path("direct").asBoolean()).isTrue();
        assertThat(entry(all, ownMember).path("direct").asBoolean()).isFalse();
        JsonNode second = entry(all, indirect);
        assertThat(second.path("direct").asBoolean()).isFalse();
        JsonNode relationship = second.path("relationships").get(0);
        assertThat(relationship.path("type").asString()).isEqualTo("PROJECT_MEMBER");
        assertThat(relationship.path("project").path("id").asString()).isEqualTo(project.id().toString());
        assertThat(relationship.path("organizations").get(0).path("id").asString()).isEqualTo(
            this.child.id().toString()
        );
        assertThat(this.get(indirect, this.organization.at("organization-people")).status()).isEqualTo(403);
    }

    @Test
    @Tag("requirement:WORKSPACE-AC-0015")
    @DisplayName("shows and counts nothing of an Organization that refuses the caller")
    void shouldHideARefusingSource() {
        UUID hidden = this.person();
        UUID shown = this.person();
        ok(this.member(this.child, "organization-people", hidden));
        ok(this.member(this.grandchild, "organization-people", shown));
        this.project(this.child, "secret");
        this.administer(this.grandchild);

        Answer people = this.people("&includeDescendants=true");
        Answer sources = this.get(this.viewer, this.address("sources", "&includeDescendants=true"));
        Answer projects = this.get(this.viewer, this.address("projects", "&includeDescendants=true"));
        Answer filtered = this.people("&includeDescendants=true&sourceOrganizationId=" + this.child.id());

        assertThat(ids(people.data())).contains(shown).doesNotContain(hidden);
        assertThat(people.json().toString()).doesNotContain(this.child.id().toString());
        assertThat(
            sources
                .data()
                .valueStream()
                .map(item -> item.path("id").asString())
        ).containsExactlyInAnyOrder(this.organization.id().toString(), this.grandchild.id().toString());
        assertThat(projects.data().toString()).doesNotContain("secret");
        assertThat(filtered.json().path("meta").path("pagination").path("offset").path("totalItems").asInt()).isZero();
    }

    @Test
    @Tag("requirement:WORKSPACE-AC-0015")
    @Tag("testcase:PEOPLE-TC-0221:QVxZT32M")
    @DisplayName("gives nothing of an Organization below to permission in the parent alone")
    void shouldGiveNothingBelowToAParentPermission() {
        UUID above = this.person();
        UUID below = this.person();
        ok(this.member(this.organization, "organization-people", above));
        ok(this.member(this.child, "organization-people", below));
        Place project = this.project(this.child, "unreachable");
        UUID inProject = this.person();
        ok(this.member(project, "project-members", inProject));
        String every = "&includeDescendants=true";
        String members = every + "&relationship=PROJECT_MEMBER";
        assertThat(ids(this.people(members).data())).doesNotContain(inProject);
        assertThat(total(this.people(members))).isZero();

        Answer searched = this.people(every + "&search=" + this.username(below));
        Answer narrowed = this.people(every + "&sourceOrganizationId=" + this.child.id());
        Answer unknown = this.people(every + "&sourceOrganizationId=" + UUID.randomUUID());
        Answer past = this.people(every + "&page=5");

        assertThat(searched.data()).isEmpty();
        assertThat(total(searched)).isZero();
        assertThat(narrowed.data()).isEqualTo(unknown.data());
        assertThat(total(narrowed)).isEqualTo(total(unknown)).isZero();
        assertThat(past.data()).isEmpty();
        assertThat(total(past))
            .isEqualTo(total(this.people("")))
            .isEqualTo(total(this.people(every)));
        assertThat(ids(this.people(every + "&pageSize=100").data()))
            .contains(above)
            .doesNotContain(below, inProject);
    }

    @Test
    @Tag("requirement:WORKSPACE-AC-0015")
    @Tag("testcase:PEOPLE-TC-0223:AEYiMEOZ")
    @DisplayName("lists a Project without its members when only the Organization allows it")
    void shouldListAProjectWithoutItsMembers() {
        Place project = this.project(this.child, "closed");
        UUID member = this.person();
        ok(this.member(project, "project-members", member));
        this.administer(this.child);

        Answer projects = this.get(this.viewer, this.address("projects", "&includeDescendants=true"));
        Answer people = this.people("&includeDescendants=true");

        assertThat(projects.data().toString()).contains(project.id().toString());
        assertThat(ids(people.data())).doesNotContain(member);
        UUID membersOnly = this.reader(project, "/api/v0/project-members");
        assertThat(
            ids(ok(this.get(membersOnly, this.address("people", "&includeDescendants=true"))).data())
        ).doesNotContain(member);
        assertThat(ok(this.get(membersOnly, this.address("projects", "&includeDescendants=true"))).data()).isEmpty();
    }

    @Test
    @Tag("requirement:WORKSPACE-AC-0016")
    @Tag("testcase:PEOPLE-TC-0228:KcPIJQbr")
    @DisplayName("follows the hierarchy without changing any record")
    void shouldFollowTheHierarchy() {
        UUID person = this.person();
        ok(this.member(this.grandchild, "organization-people", person));
        this.administer(this.grandchild);
        List<String> records = this.memberships().stream().map(String::valueOf).toList();
        assertThat(ids(this.people("&includeDescendants=true").data())).contains(person);

        UUID reader = this.person();
        this.permit(this.otherOrganization, reader, allow("directory", "GET", "/api/v0/organization-directory/.*"));
        this.permit(this.grandchild, reader, allow("list_source", "GET", "/api/v0/organization-people"));
        String there = this.otherOrganization.at("organization-directory/people") + "&includeDescendants=true";
        assertThat(ids(ok(this.get(reader, there)).data())).doesNotContain(person);

        this.move(this.grandchild, this.otherOrganization);
        assertThat(ids(ok(this.get(reader, there)).data())).contains(person);

        assertThat(ids(this.people("&includeDescendants=true").data())).doesNotContain(person);
        assertThat(this.memberships().stream().map(String::valueOf).toList()).isEqualTo(records);
    }

    @Test
    @Tag("requirement:WORKSPACE-AC-0017")
    @Tag("testcase:WORKSPACE-TC-0348:9iOdqM9V")
    @DisplayName("lists a Project of several Organizations once, with their roles")
    void shouldListASharedProjectOnce() {
        Place project = this.project(this.child, "together");
        this.jdbc.update(
            """
            insert into project_organizations (project_id, organization_id, participation_role, project_key)
            values (?, ?, 'CONTRIBUTOR', 'together')
            """,
            project.id(),
            this.grandchild.id()
        );
        Place sibling = this.organization("sibling");
        this.move(sibling, this.organization);
        this.participate(project, sibling);
        this.jdbc.update(
            "update project_organizations set participation_role = 'OWNER' where organization_id = ?",
            sibling.id()
        );
        Place one = this.project(this.child, "samekey");
        Place two = this.project(sibling, "samekey");
        this.administer(sibling);
        this.administer(this.child);
        this.administer(this.grandchild);

        Answer answer = this.get(
            this.viewer,
            this.address("projects", "&includeDescendants=true&search=togeth&pageSize=1")
        );

        assertThat(answer.json().path("meta").path("pagination").path("offset").path("totalItems").asInt()).isEqualTo(
            1
        );
        assertThat(
            answer
                .data()
                .get(0)
                .path("organizations")
                .valueStream()
                .map(item -> item.path("organization").path("key").asString() + " " + item.path("role").asString())
        ).containsExactlyInAnyOrder("child OWNER", "grandchild CONTRIBUTOR", "sibling OWNER");
        JsonNode same = ok(
            this.get(this.viewer, this.address("projects", "&includeDescendants=true&search=samekey"))
        ).data();
        assertThat(projectIds(same)).containsExactlyInAnyOrder(one.id(), two.id());
        same.forEach(item -> assertThat(item.path("organizations").size()).isEqualTo(1));
    }

    @Test
    @DisplayName("searches, narrows and pages over what the caller may see")
    void shouldSearchNarrowAndPage() {
        UUID member = this.person();
        UUID contractor = this.person();
        ok(this.member(this.organization, "organization-people", member));
        this.engage(this.organization, contractor);

        Answer page = this.people("&pageSize=1&relationship=CONTRACTOR");
        Answer found = this.people("&search=" + this.username(member).toUpperCase(java.util.Locale.ROOT));
        Answer wildcard = this.people("&search=%25");

        assertThat(ids(page.data())).containsExactly(contractor);
        assertThat(page.json().path("meta").path("pagination").path("offset").path("totalItems").asInt()).isEqualTo(1);
        assertThat(ids(found.data())).containsExactly(member);
        assertThat(wildcard.data()).isEmpty();
        for (String view : List.of("people", "projects")) {
            assertThat(this.get(this.viewer, this.address(view, "&search=" + "a".repeat(256))).status()).isEqualTo(422);
        }
    }

    @Test
    @DisplayName("refuses a caller without permission, and a Project as the scope")
    void shouldRefuseWithoutPermission() {
        Place project = this.project(this.organization, "own");

        assertThat(this.get(this.person(), this.address("people", "")).status()).isEqualTo(403);
        assertThat(this.get(this.child.administrator(), this.address("people", "")).status()).isEqualTo(403);
        assertThat(this.get(project.administrator(), project.at("organization-directory/people")).status()).isEqualTo(
            403
        );
        assertThat(this.get(this.viewer, "/api/v0/organization-directory/people").status()).isEqualTo(403);
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0215:T0xkt6K-")
    @DisplayName("reads every level below, and never a parent, a sibling or another root")
    void shouldReadOnlyTheOrganizationAndBelow() {
        Place third = this.organization("third-level");
        Place fourth = this.organization("fourth-level");
        this.move(third, this.grandchild);
        this.move(fourth, third);
        Place fifth = this.organization("fifth-level");
        this.move(fifth, fourth);
        Place contributed = this.project(this.otherOrganization, "lent");
        this.participate(contributed, third);
        UUID engaged = this.person();
        UUID lent = this.person();
        this.engage(fifth, engaged);
        ok(this.member(contributed, "project-members", lent));
        this.administer(fifth);
        this.administer(contributed);
        UUID ownPerson = this.person();
        UUID ownProjectMember = this.person();
        Place nearby = this.project(this.child, "nearby");
        ok(this.member(this.child, "organization-people", ownPerson));
        ok(this.member(nearby, "project-members", ownProjectMember));
        this.administer(nearby);
        Place sibling = this.organization("sibling");
        this.move(sibling, this.organization);
        Place own = this.project(fourth, "deep");
        UUID above = this.person();
        UUID beside = this.person();
        UUID elsewhere = this.person();
        UUID deepest = this.person();
        UUID projectOnly = this.person();
        ok(this.member(this.organization, "organization-people", above));
        ok(this.member(sibling, "organization-people", beside));
        ok(this.member(this.otherOrganization, "organization-people", elsewhere));
        ok(this.member(fourth, "organization-people", deepest));
        ok(this.member(own, "project-members", projectOnly));
        for (Place place : List.of(this.child, this.grandchild, third, fourth, sibling, own)) {
            this.administer(place);
        }
        this.archiveOrganization(fifth);

        JsonNode mine = ok(this.get(this.viewer, this.child.at("organization-directory/people"))).data();
        JsonNode all = ok(
            this.get(this.viewer, this.child.at("organization-directory/people") + "&includeDescendants=true")
        ).data();

        assertThat(ids(mine)).contains(ownPerson, ownProjectMember);
        assertThat(ids(mine)).doesNotContain(above, beside, elsewhere, deepest, projectOnly, engaged, lent);
        assertThat(ids(all)).contains(deepest, projectOnly, engaged, lent).doesNotContain(above, beside, elsewhere);
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0216:GYlxAilv")
    @DisplayName("counts a person with many relationships once, on one page, with every relationship")
    void shouldCountAPersonOnceAcrossPages() {
        Place project = this.sharedByChildAndGrandchild();
        UUID busy = this.person();
        ok(this.member(this.organization, "organization-people", busy));
        ok(this.member(this.child, "organization-people", busy));
        this.engage(this.grandchild, busy);
        this.engage(this.grandchild, busy, "PARTNER");
        ok(this.member(project, "project-members", busy));
        ok(this.represent(project, busy, this.child));
        for (int index = 0; index < 4; index++) {
            ok(this.member(this.child, "organization-people", this.person()));
        }
        this.administer(this.child);
        this.administer(this.grandchild);
        this.administer(project);

        List<UUID> paged = new ArrayList<>();
        Answer first = this.people("&includeDescendants=true&pageSize=2");
        int total = first.json().path("meta").path("pagination").path("offset").path("totalItems").asInt();
        for (int page = 1; paged.size() < total && page < 20; page++) {
            paged.addAll(ids(this.people("&includeDescendants=true&pageSize=2&page=" + page).data()));
        }
        JsonNode entry = entry(this.people("&includeDescendants=true&pageSize=100").data(), busy);

        assertThat(paged).hasSize(total).doesNotHaveDuplicates().contains(busy);
        assertThat(
            entry
                .path("relationships")
                .valueStream()
                .map(item -> item.path("type").asString())
        ).containsExactlyInAnyOrder("MEMBERSHIP", "MEMBERSHIP", "CONTRACTOR", "PARTNER", "PROJECT_MEMBER");
        JsonNode membership = entry
            .path("relationships")
            .valueStream()
            .filter(item -> item.path("type").asString().equals("PROJECT_MEMBER"))
            .findFirst()
            .orElseThrow();
        assertThat(membership.path("organizations").size()).isEqualTo(2);
        assertThat(membership.path("represents").size()).isEqualTo(1);
        assertThat(membership.path("represents").get(0).path("id").asString()).isEqualTo(this.child.id().toString());
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0218:0mB_ALsI")
    @DisplayName("lists only what is current today in UTC")
    void shouldListOnlyCurrentRelationships() {
        Place project = this.project(this.organization, "dated");
        UUID startsToday = this.person();
        UUID endsToday = this.person();
        UUID ended = this.person();
        UUID upcoming = this.person();
        UUID formerMember = this.person();
        this.record(this.organization, "organization-people", startsToday, TODAY, null);
        this.record(this.organization, "organization-people", endsToday, TODAY.minusDays(3), TODAY);
        this.record(this.organization, "organization-people", ended, TODAY.minusDays(3), TODAY.minusDays(1));
        this.record(this.organization, "organization-people", upcoming, TODAY.plusDays(1), null);
        this.record(project, "project-members", formerMember, TODAY.minusDays(3), TODAY.minusDays(1));
        UUID joinsToday = this.person();
        UUID leavesToday = this.person();
        UUID joinsTomorrow = this.person();
        this.record(project, "project-members", joinsToday, TODAY, null);
        this.record(project, "project-members", leavesToday, TODAY.minusDays(3), TODAY);
        this.record(project, "project-members", joinsTomorrow, TODAY.plusDays(1), null);
        ok(this.represent(project, joinsToday, this.organization));
        ok(
            this.call(
                project.administrator(),
                "POST",
                project.at("project-members/" + leavesToday + "/representations"),
                Map.of(
                    "organizationId",
                    this.organization.id(),
                    "startDate",
                    TODAY.toString(),
                    "endDate",
                    TODAY.toString()
                )
            )
        );
        this.jdbc.update(
            "update project_representations set start_date = ?, end_date = ? where user_id = ?",
            TODAY.minusDays(2),
            TODAY.minusDays(1),
            leavesToday
        );
        UUID representsTomorrow = this.person();
        this.record(project, "project-members", representsTomorrow, TODAY, null);
        ok(
            this.call(
                project.administrator(),
                "POST",
                project.at("project-members/" + representsTomorrow + "/representations"),
                Map.of("organizationId", this.organization.id(), "startDate", TODAY.plusDays(1).toString())
            )
        );
        UUID representsUntilToday = this.person();
        this.record(project, "project-members", representsUntilToday, TODAY.minusDays(3), TODAY);
        ok(
            this.call(
                project.administrator(),
                "POST",
                project.at("project-members/" + representsUntilToday + "/representations"),
                Map.of(
                    "organizationId",
                    this.organization.id(),
                    "startDate",
                    TODAY.toString(),
                    "endDate",
                    TODAY.toString()
                )
            )
        );
        // Whatever the time of the run, one of these zones has another date than UTC.
        String zone = LocalTime.now(ZoneOffset.UTC).getHour() >= 12 ? "Pacific/Kiritimati" : "Etc/GMT+12";
        this.jdbc.update(
            """
            insert into user_settings (user_id, time_zone) values (?, ?)
            on conflict (user_id) do update set time_zone = excluded.time_zone
            """,
            this.viewer,
            zone
        );
        this.administer(project);

        JsonNode people = this.people("&pageSize=100").data();
        List<UUID> listed = ids(people);

        assertThat(listed)
            .contains(startsToday, endsToday)
            .doesNotContain(ended, upcoming, formerMember, joinsTomorrow);
        assertThat(listed).contains(joinsToday, leavesToday);
        assertThat(
            entry(people, representsUntilToday).path("relationships").get(0).path("represents").size()
        ).isEqualTo(1);
        assertThat(entry(people, representsTomorrow).path("relationships").get(0).path("represents")).isEmpty();
        assertThat(entry(people, joinsToday).path("relationships").get(0).path("represents").size()).isEqualTo(1);
        assertThat(entry(people, leavesToday).path("relationships").get(0).path("represents")).isEmpty();
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0219:ghvvJvFK")
    @DisplayName("lists no unavailable account, no System User and nobody who has only access")
    void shouldListNoUnavailableAccount() {
        List<UUID> unavailable = new ArrayList<>();
        for (String status : List.of("SUSPENDED", "DISABLED", "RETAINED", "TOMBSTONE")) {
            UUID person = this.person();
            ok(this.member(this.organization, "organization-people", person));
            this.makeUnavailable(person, status);
            unavailable.add(person);
        }
        UUID system = Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );
        this.jdbc.update(
            """
            insert into organization_affiliations
                (id, organization_id, user_id, affiliation_type, start_date, created_at, version)
            values (?, ?, ?, 'MEMBERSHIP', ?, now(), 0)
            """,
            UUID.randomUUID(),
            this.organization.id(),
            system,
            TODAY
        );
        unavailable.add(system);
        UUID onlyAccess = this.person();
        UUID role = this.role(this.organization, unique("nothing"));
        ok(this.grant(this.organization.administrator(), this.organization, onlyAccess, role));

        Answer answer = this.people("&pageSize=100");

        assertThat(ids(answer.data())).doesNotContainAnyElementsOf(unavailable).doesNotContain(onlyAccess);
        assertThat(answer.json().path("meta").path("pagination").path("offset").path("totalItems").asInt()).isEqualTo(
            ids(answer.data()).size()
        );
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0220:uyE_j7-o")
    @Tag("testcase:WORKSPACE-TC-0351:ZT4eAE3a")
    @DisplayName("records nothing and opens nothing")
    void shouldGiveNoAccess() {
        Place project = this.project(this.child, "closedwork");
        UUID listed = this.person();
        ok(this.member(project, "project-members", listed));
        ok(this.member(this.child, "organization-people", listed));
        this.administer(this.child);
        ok(this.represent(project, listed, this.child));
        this.administer(project);
        List<String> closed = List.of(this.organization.at("tickets"), this.child.at("tickets"), project.at("tickets"));
        List<String> records = this.memberships().stream().map(String::valueOf).toList();
        List<String> rules = this.stored().stream().map(String::valueOf).toList();

        String represented = "select * from project_representations order by id";
        List<String> representations = this.jdbc.queryForList(represented).stream().map(String::valueOf).toList();
        UUID reader = this.reader(this.child, "/api/v0/organization-people");
        List<String> readerClosed = List.of(this.child.at("tickets"), project.at("tickets"));
        readerClosed.forEach(path -> assertThat(this.get(reader, path).status()).as(path).isEqualTo(403));
        records = this.memberships().stream().map(String::valueOf).toList();
        rules = this.stored().stream().map(String::valueOf).toList();

        ok(this.get(reader, this.address("people", "&includeDescendants=true")));
        this.people("&includeDescendants=true&search=person&relationship=MEMBERSHIP");
        ok(this.get(this.viewer, this.address("projects", "&includeDescendants=true")));

        assertThat(this.memberships().stream().map(String::valueOf).toList()).isEqualTo(records);
        assertThat(this.stored().stream().map(String::valueOf).toList()).isEqualTo(rules);
        assertThat(this.jdbc.queryForList(represented).stream().map(String::valueOf).toList()).isEqualTo(
            representations
        );
        readerClosed.forEach(path -> assertThat(this.get(reader, path).status()).as(path).isEqualTo(403));
        closed.forEach(path -> assertThat(this.get(listed, path).status()).as(path).isEqualTo(403));
    }

    @Test
    @Tag("testcase:WORKSPACE-TC-0351:ZT4eAE3a")
    @DisplayName("lists a Project that the viewer can then not open or change")
    void shouldNotOpenAListedProject() {
        Place project = this.project(this.child, "listedonly");
        UUID reader = this.reader(this.child, "/api/v0/projects");

        Answer listed = ok(this.get(reader, this.address("projects", "&includeDescendants=true")));

        assertThat(listed.data().toString()).contains(project.id().toString());
        assertThat(this.get(reader, project.at("tickets")).status()).isEqualTo(403);
        assertThat(this.get(reader, project.at("project-members")).status()).isEqualTo(403);
        String change = this.child.at("projects/" + project.id());
        assertThat(this.call(reader, "PATCH", change, Map.of("name", "Renamed")).status()).isEqualTo(403);
        assertThat(
            this.call(
                reader,
                "POST",
                this.child.at("projects/" + project.id() + "/invitations"),
                Map.of("organizationKey", this.key(this.grandchild), "role", "CONTRIBUTOR")
            ).status()
        ).isEqualTo(403);
        assertThat(
            this.call(
                reader,
                "DELETE",
                this.child.at("projects/" + project.id() + "/organizations/" + this.child.id()),
                null
            ).status()
        ).isEqualTo(403);
        assertThat(
            this.call(reader, "POST", this.child.at("projects/" + project.id() + "/archive"), null).status()
        ).isEqualTo(403);
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0222:wgIESDp_")
    @DisplayName("leaves a refusing Organization in the middle out without a trace")
    void shouldSkipARefusingMiddle() {
        UUID both = this.person();
        UUID middleOnly = this.person();
        ok(this.member(this.organization, "organization-people", both));
        ok(this.member(this.child, "organization-people", both));
        ok(this.member(this.grandchild, "organization-people", both));
        ok(this.member(this.child, "organization-people", middleOnly));
        this.administer(this.grandchild);

        Answer people = this.people("&includeDescendants=true");

        assertThat(ids(people.data())).contains(both).doesNotContain(middleOnly);
        assertThat(entry(people.data(), both).path("relationships").size()).isEqualTo(2);
        assertThat(people.json().toString()).doesNotContain(this.child.id().toString());
        assertThat(total(people)).isEqualTo(ids(people.data()).size());
        assertThat(ids(this.people("&includeDescendants=true&search=" + this.username(middleOnly)).data())).isEmpty();
        assertThat(
            ok(this.get(this.viewer, this.address("sources", "&includeDescendants=true")))
                .data()
                .toString()
        ).doesNotContain(this.child.id().toString());
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0224:xmdYcCfo")
    @Tag("testcase:WORKSPACE-TC-0350:uA3s2vbC")
    @DisplayName("names no Organization that the viewer cannot read")
    void shouldNameOnlyReadableOrganizations() {
        Place project = this.sharedByChildAndGrandchild();
        this.project(this.grandchild, "hiddenproject");
        this.participate(project, this.otherOrganization);
        UUID member = this.person();
        ok(this.member(project, "project-members", member));
        ok(this.represent(project, member, this.grandchild));
        this.administer(this.child);
        this.administer(project);

        Answer people = this.people("&includeDescendants=true");
        Answer projects = ok(this.get(this.viewer, this.address("projects", "&includeDescendants=true")));
        Answer searched = ok(this.get(this.viewer, this.address("projects", "&includeDescendants=true&search=hidden")));

        for (Answer answer : List.of(people, projects)) {
            assertThat(answer.data().toString())
                .doesNotContain(this.grandchild.id().toString())
                .doesNotContain(this.otherOrganization.id().toString());
        }
        assertThat(ids(people.data())).contains(member);
        assertThat(projectIds(projects.data())).contains(project.id());
        assertThat(projects.data().toString()).contains(this.child.id().toString());
        assertThat(projects.data().toString()).doesNotContain("hiddenproject");
        assertThat(searched.data()).isEmpty();
        assertThat(total(searched)).isZero();
        assertThat(total(projects)).isEqualTo(projects.data().size());
        Answer unreadable = ok(
            this.get(
                this.viewer,
                this.address("projects", "&includeDescendants=true&sourceOrganizationId=" + this.grandchild.id())
            )
        );
        assertThat(unreadable.data()).isEmpty();
        assertThat(total(unreadable)).isZero();
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0225:veiUJGmh")
    @DisplayName("applies a Deny of a source or of the Instance before merging and counting")
    void shouldApplyADenyBeforeCounting() {
        Place project = this.project(this.grandchild, "denied");
        UUID hidden = this.person();
        UUID inProject = this.person();
        UUID shown = this.person();
        ok(this.member(this.child, "organization-people", hidden));
        ok(this.member(project, "project-members", inProject));
        ok(this.member(this.grandchild, "organization-people", shown));
        UUID twice = this.person();
        ok(this.member(this.organization, "organization-people", twice));
        ok(this.member(this.child, "organization-people", twice));
        this.administer(this.child);
        this.administer(this.grandchild);
        this.administer(project);
        assertThat(ids(this.people("&includeDescendants=true").data())).contains(hidden, inProject, shown);

        this.permit(
            this.child,
            this.viewer,
            List.of(
                object("hide_person", "deny", "GET", "/api/v0/organization-people", "object.id == \"" + hidden + "\"")
            )
        );
        JsonNode before = entry(this.people("&includeDescendants=true&pageSize=100").data(), twice);
        assertThat(before.path("direct").asBoolean()).isTrue();
        assertThat(before.path("relationships").size()).isEqualTo(2);
        this.permit(
            this.organization,
            this.viewer,
            List.of(
                object("hide_twice", "deny", "GET", "/api/v0/organization-people", "object.id == \"" + twice + "\"")
            )
        );
        JsonNode covered = entry(this.people("&includeDescendants=true&pageSize=100").data(), twice);
        assertThat(covered.path("direct").asBoolean()).isFalse();
        assertThat(covered.path("relationships").size()).isEqualTo(1);
        this.permit(project, this.viewer, List.of(request("hide_members", "deny", "GET", "/api/v0/project-members")));
        Answer after = this.people("&includeDescendants=true&pageSize=1");

        assertThat(ids(this.people("&includeDescendants=true&pageSize=100").data()))
            .contains(shown)
            .doesNotContain(hidden, inProject);
        assertThat(ids(after.data())).hasSize(1);
        JsonNode remaining = this.people("&includeDescendants=true&pageSize=100").data();
        assertThat(total(after)).isEqualTo(ids(remaining).size());
        for (int page = 1; page < total(after); page++) {
            assertThat(ids(this.people("&includeDescendants=true&pageSize=1&page=" + page).data())).hasSize(1);
        }
        assertThat(entry(remaining, shown).path("direct").asBoolean()).isFalse();
        assertThat(entry(remaining, shown).path("relationships").size()).isEqualTo(1);

        UUID statement = this.create(
            this.operator,
            this.instance,
            "statements",
            applying(
                object("hide_shown", "deny", "GET", "/api/v0/organization-people", "object.id == \"" + shown + "\""),
                "every_organization"
            )
        );
        UUID role = this.create(
            this.operator,
            this.instance,
            "roles",
            Map.of("code", unique("denied"), "displayName", "Denied", "statementIds", new UUID[] { statement })
        );
        this.jdbc.update(
            """
            insert into subject_role_bindings (id, subject_type, subject_id, role_id)
            values (?, 'identity:user', ?, ?)
            """,
            UUID.randomUUID(),
            this.operator,
            role
        );
        this.permit(
            this.grandchild,
            this.viewer,
            List.of(request("hide_source", "deny", "GET", "/api/v0/organization-people"))
        );
        assertThat(ids(this.people("&includeDescendants=true&pageSize=100").data())).doesNotContain(shown);
        String everyone = "&includeDescendants=true&pageSize=100";

        assertThat(ids(ok(this.get(this.operator, this.address("people", everyone))).data()))
            .contains(hidden, inProject)
            .doesNotContain(shown);
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0226:ms4xZRpq")
    @DisplayName("orders by name, finds wildcards as text and pages equal names once each")
    void shouldOrderAndPageByName() {
        UUID percent = this.named("100%", "Person");
        UUID first = this.named("Aaron", "Person");
        UUID twin = this.named("Same", "Name");
        UUID otherTwin = this.named("Same", "Name");
        ok(this.member(this.organization, "organization-people", percent));
        ok(this.member(this.child, "organization-people", first));
        ok(this.member(this.organization, "organization-people", twin));
        ok(this.member(this.grandchild, "organization-people", otherTwin));
        this.administer(this.child);
        this.administer(this.grandchild);

        List<UUID> paged = new ArrayList<>();
        for (int page = 1; page <= 4; page++) {
            paged.addAll(
                ids(this.people("&includeDescendants=true&relationship=MEMBERSHIP&pageSize=1&page=" + page).data())
            );
        }

        assertThat(paged).containsExactlyInAnyOrder(percent, first, twin, otherTwin);
        assertThat(paged.subList(0, 2)).containsExactly(percent, first);
        assertThat(ids(this.people("&search=%25").data())).containsExactly(percent);
        assertThat(ids(this.people("&search=_").data())).isEmpty();
        assertThat(
            ids(this.people("&includeDescendants=true&search=" + this.username(otherTwin)).data())
        ).containsExactly(otherTwin);
        assertThat(ids(this.people("&includeDescendants=true&search=aaron%20pers").data())).containsExactly(first);
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0227:-DjqNmqg")
    @DisplayName("narrows by source or type and still shows every relationship")
    void shouldKeepAllRelationshipsWhenNarrowed() {
        UUID both = this.person();
        UUID direct = this.person();
        ok(this.member(this.organization, "organization-people", both));
        this.engage(this.child, both);
        ok(this.member(this.organization, "organization-people", direct));
        this.administer(this.child);

        Answer bySource = this.people("&includeDescendants=true&sourceOrganizationId=" + this.child.id());
        Answer byType = this.people("&includeDescendants=true&relationship=CONTRACTOR");

        for (Answer answer : List.of(bySource, byType)) {
            assertThat(ids(answer.data())).containsExactly(both);
            assertThat(entry(answer.data(), both).path("relationships").size()).isEqualTo(2);
            assertThat(
                answer.json().path("meta").path("pagination").path("offset").path("totalItems").asInt()
            ).isEqualTo(1);
        }
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0230:4fgylVhC")
    @DisplayName("forgets an ended record, a suspended person and a revoked permission at the next request")
    void shouldForgetAtTheNextRequest() {
        UUID leaving = this.person();
        UUID suspended = this.person();
        UUID stays = this.person();
        ok(this.member(this.child, "organization-people", leaving));
        ok(this.member(this.child, "organization-people", suspended));
        ok(this.member(this.child, "organization-people", stays));
        UUID reader = this.reader(this.child, "/api/v0/organization-people");
        assertThat(ids(ok(this.get(reader, this.address("people", "&includeDescendants=true"))).data())).contains(
            leaving,
            suspended,
            stays
        );

        this.jdbc.update(
            "update organization_affiliations set start_date = ?, end_date = ? where user_id = ?",
            TODAY.minusDays(2),
            TODAY.minusDays(1),
            leaving
        );
        this.jdbc.update("update users set status = 'SUSPENDED' where id = ?", suspended);
        assertThat(ids(ok(this.get(reader, this.address("people", "&includeDescendants=true"))).data()))
            .contains(stays)
            .doesNotContain(leaving, suspended);

        UUID other = this.reader(this.child, "/api/v0/organization-people");
        UUID deleted = this.person();
        ok(this.member(this.child, "organization-people", deleted));
        assertThat(ids(ok(this.get(reader, this.address("people", "&includeDescendants=true"))).data())).contains(
            deleted
        );
        this.makeUnavailable(deleted, "TOMBSTONE");
        assertThat(ids(ok(this.get(other, this.address("people", "&includeDescendants=true"))).data()))
            .contains(stays)
            .doesNotContain(deleted);
        Place shared = this.project(this.organization("outside"), "shared");
        UUID participant = this.person();
        this.participate(shared, this.child);
        ok(this.member(shared, "project-members", participant));
        this.administer(this.child);
        this.administer(shared);
        assertThat(ids(this.people("&includeDescendants=true&pageSize=100").data())).contains(participant);
        this.jdbc.update(
            "delete from project_organizations where project_id = ? and organization_id = ?",
            shared.id(),
            this.child.id()
        );
        assertThat(ids(this.people("&includeDescendants=true&pageSize=100").data())).doesNotContain(participant);

        // What one User was just answered is not an answer for a User with fewer permissions.
        UUID bare = this.person();
        this.permit(this.organization, bare, allow("directory_bare", "GET", "/api/v0/organization-directory/.*"));
        assertThat(ids(ok(this.get(reader, this.address("people", "&includeDescendants=true"))).data())).contains(
            stays
        );
        assertThat(ok(this.get(bare, this.address("people", "&includeDescendants=true"))).data()).isEmpty();
        ok(this.grant(this.operator, this.child, reader));
        assertThat(ids(ok(this.get(reader, this.address("people", "&includeDescendants=true"))).data())).doesNotContain(
            stays
        );
    }

    @Test
    @Tag("testcase:WORKSPACE-TC-0349:Kfa75UYM")
    @DisplayName("lists Projects of the Organization first, then below, by name, searched by name and key")
    void shouldSearchAndOrderProjects() {
        Place own = this.project(this.organization, "alpha");
        Place below = this.project(this.child, "bravo");
        Place deeper = this.project(this.grandchild, "charlie");
        this.jdbc.update("update projects set name = 'Zebra crossing' where id = ?", deeper.id());
        this.administer(this.grandchild);
        this.administer(this.child);
        ok(this.call(this.child.administrator(), "POST", this.child.at("projects/" + below.id() + "/archive"), null));

        Answer direct = ok(this.get(this.viewer, this.address("projects", "")));
        Answer all = ok(this.get(this.viewer, this.address("projects", "&includeDescendants=true")));
        Answer byKey = ok(this.get(this.viewer, this.address("projects", "&includeDescendants=true&search=BRAV")));
        Answer bySource = ok(
            this.get(
                this.viewer,
                this.address("projects", "&includeDescendants=true&sourceOrganizationId=" + this.child.id())
            )
        );

        assertThat(projectIds(direct.data())).contains(own.id()).doesNotContain(below.id());
        assertThat(
            all
                .data()
                .valueStream()
                .map(item -> item.path("name").asString())
        ).isSorted();
        assertThat(projectIds(all.data())).contains(own.id(), below.id(), deeper.id());
        for (String text : List.of("zebra", "charlie")) {
            assertThat(
                projectIds(
                    ok(
                        this.get(this.viewer, this.address("projects", "&includeDescendants=true&search=" + text))
                    ).data()
                )
            ).containsExactly(deeper.id());
        }
        assertThat(projectIds(byKey.data())).containsExactly(below.id());
        assertThat(byKey.data().get(0).path("archived").asBoolean()).isTrue();
        assertThat(projectIds(bySource.data())).containsExactly(below.id());
        assertThat(total(all)).isEqualTo(all.data().size());
        assertThat(total(byKey)).isEqualTo(1);
        assertThat(total(bySource)).isEqualTo(1);
        String name = all
            .data()
            .valueStream()
            .filter(item -> item.path("id").asString().equals(own.id().toString()))
            .findFirst()
            .orElseThrow()
            .path("name")
            .asString();
        assertThat(
            projectIds(ok(this.get(this.viewer, this.address("projects", "&search=" + name.substring(0, 4)))).data())
        ).contains(own.id());
    }

    @Test
    @Tag("testcase:WORKSPACE-TC-0352:BAo1cNTv")
    @DisplayName("adds nothing of an Organization below to the Tickets, Types and Fields")
    void shouldKeepWorkApart() {
        this.work(this.child, "NUMBER", 1, "Below");
        this.work(this.project(this.grandchild, "working"), "NUMBER", 2, "Further below");
        this.administer(this.child);
        this.administer(this.grandchild);

        for (String resource : List.of("tickets", "ticket-types", "ticket-fields")) {
            Answer answer = ok(this.get(this.viewer, this.organization.at(resource)));
            assertThat(answer.data()).as(resource).isEmpty();
            assertThat(total(answer)).as(resource).isZero();
        }
        String open = URLEncoder.encode("object.status == \"OPEN\"", StandardCharsets.UTF_8);
        assertThat(total(ok(this.get(this.viewer, this.organization.at("tickets") + "&filterBy=" + open)))).isZero();
    }

    @Test
    @Tag("testcase:WORKSPACE-TC-0353:pt3XHUBZ")
    @Tag("testcase:PEOPLE-TC-0230:4fgylVhC")
    @DisplayName("follows a moved Organization, a participation and a permission with the next request")
    void shouldFollowChangesInTheProjectDirectory() {
        Place project = this.project(this.grandchild, "moving");
        UUID reader = this.reader(this.grandchild, "/api/v0/projects");
        String address = this.address("projects", "&includeDescendants=true");
        assertThat(projectIds(ok(this.get(reader, address)).data())).containsExactly(project.id());

        this.move(this.grandchild, this.otherOrganization);
        assertThat(ok(this.get(reader, address)).data()).isEmpty();

        this.move(this.grandchild, this.child);
        JsonNode before = ok(this.get(reader, address)).data().get(0);
        Place owner = this.project(this.otherOrganization, "joined");
        this.participate(owner, this.grandchild);
        assertThat(projectIds(ok(this.get(reader, address)).data())).containsExactlyInAnyOrder(
            project.id(),
            owner.id()
        );
        this.jdbc.update(
            "delete from project_organizations where project_id = ? and organization_id = ?",
            owner.id(),
            this.grandchild.id()
        );
        JsonNode after = ok(this.get(reader, address)).data();
        assertThat(projectIds(after)).containsExactly(project.id());
        for (String identity : List.of("id", "key", "name")) {
            assertThat(after.get(0).path(identity)).isEqualTo(before.path(identity));
        }
        ok(this.grant(this.operator, this.grandchild, reader));
        assertThat(ok(this.get(reader, address)).data()).isEmpty();
    }

    /// Returns somebody who may read the directory and, in one source, one list of it.
    private UUID reader(Place source, String path) {
        UUID reader = this.person();
        // A second reader of the same test needs Statements with codes of their own.
        String own = "_" + reader.toString().replace("-", "");
        this.permit(this.organization, reader, allow("directory" + own, "GET", "/api/v0/organization-directory/.*"));
        this.permit(source, reader, allow("list_source" + own, "GET", path));
        return reader;
    }

    private static List<Map<String, Object>> allow(String name, String method, String path) {
        return List.of(request(name, "allow", method, path), object(name + "_objects", "allow", method, path, "true"));
    }

    private void permit(Place place, UUID person, List<Map<String, Object>> statements) {
        if (statements.isEmpty()) {
            return;
        }
        UUID[] ids = statements
            .stream()
            .map(statement -> this.create(place.administrator(), place, "statements", statement))
            .toArray(UUID[]::new);
        UUID role = this.role(place, unique("clerk"), ids);
        List<UUID> roles = new ArrayList<>();
        this.jdbc.query(
            """
            select b.role_id from subject_role_bindings b join roles r on r.id = b.role_id
            join access_scopes s on s.id = r.access_scope_id
            where b.subject_id = ? and coalesce(s.project_id, s.organization_id) = ?
            """,
            row -> {
                roles.add(UUID.fromString(Objects.requireNonNull(row.getString(1))));
            },
            person,
            place.id()
        );
        roles.add(role);
        ok(this.grant(this.operator, place, person, roles.toArray(UUID[]::new)));
    }

    private void makeUnavailable(UUID person, String state) {
        if (state.equals("SUSPENDED") || state.equals("DISABLED")) {
            this.jdbc.update("update users set status = ? where id = ?", state, person);
            return;
        }
        this.jdbc.update(
            """
            insert into application_configuration (configuration_key, configuration_value)
            values ('retention.user', ?)
            on conflict (configuration_key)
            do update set configuration_value = excluded.configuration_value
            """,
            state.equals("RETAINED") ? "P30D" : "P0D"
        );
        ok(this.call(this.operator, "DELETE", "/api/v0/users/" + person, null));
        this.jdbc.update("delete from application_configuration where configuration_key = 'retention.user'");
    }

    private Place sharedByChildAndGrandchild() {
        Place project = this.project(this.child, "both");
        this.participate(project, this.grandchild);
        return project;
    }

    private void participate(Place project, Place organizationPlace) {
        this.jdbc.update(
            """
            insert into project_organizations (project_id, organization_id, participation_role, project_key)
            select id, ?, 'CONTRIBUTOR', project_key from projects where id = ?
            """,
            organizationPlace.id(),
            project.id()
        );
    }

    private Answer represent(Place project, UUID person, Place represented) {
        return this.call(
            project.administrator(),
            "POST",
            project.at("project-members/" + person + "/representations"),
            Map.of("organizationId", represented.id(), "startDate", TODAY.toString())
        );
    }

    private void record(Place place, String resource, UUID person, LocalDate start, @Nullable LocalDate end) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("startDate", start.toString());
        if (end != null) {
            body.put("endDate", end.toString());
        }
        ok(this.call(place.administrator(), "POST", place.at(resource + "/" + person + "/memberships"), body));
    }

    private UUID named(String first, String last) {
        UUID person = this.person();
        this.jdbc.update("update users set first_name = ?, last_name = ? where id = ?", first, last, person);
        return person;
    }

    private static List<UUID> projectIds(JsonNode projects) {
        return projects
            .valueStream()
            .map(item -> UUID.fromString(item.path("id").asString()))
            .toList();
    }

    private Answer people(String parameters) {
        return ok(this.get(this.viewer, this.address("people", parameters)));
    }

    private String address(String view, String parameters) {
        return this.organization.at("organization-directory/" + view) + parameters;
    }

    private void move(Place organizationPlace, Place parent) {
        this.jdbc.update("update organizations set parent_id = ? where id = ?", parent.id(), organizationPlace.id());
    }

    private void engage(Place place, UUID person) {
        this.engage(place, person, "CONTRACTOR");
    }

    private void engage(Place place, UUID person, String type) {
        ok(
            this.call(
                place.administrator(),
                "POST",
                place.at("organization-people/" + person + "/engagements"),
                Map.of("type", type, "startDate", TODAY.toString())
            )
        );
    }

    /// Gives the viewer the administrator Role of an Organization or a Project.
    private void administer(Place place) {
        String code = place.query().contains("projectId") ? "project-administrator" : "organization-administrator";
        Answer roles = ok(this.get(place.administrator(), place.at("roles")));
        UUID role = roles
            .data()
            .valueStream()
            .filter(item -> item.path("code").asString().equals(code))
            .map(item -> UUID.fromString(item.path("id").asString()))
            .findFirst()
            .orElseThrow();
        ok(this.grant(place.administrator(), place, this.viewer, role));
    }

    private static List<UUID> ids(JsonNode people) {
        return people
            .valueStream()
            .map(item -> UUID.fromString(item.path("userId").asString()))
            .toList();
    }

    private static JsonNode entry(JsonNode people, UUID id) {
        return people
            .valueStream()
            .filter(item -> item.path("userId").asString().equals(id.toString()))
            .findFirst()
            .orElseThrow();
    }

    private static int total(Answer answer) {
        return answer.json().path("meta").path("pagination").path("offset").path("totalItems").asInt();
    }

    private static Answer ok(Answer answer) {
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        return answer;
    }
}
