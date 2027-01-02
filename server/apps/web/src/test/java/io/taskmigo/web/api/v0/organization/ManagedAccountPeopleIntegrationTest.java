package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import tools.jackson.databind.JsonNode;

/// Lists and opens the accounts that an Organization manages among its People.
@Tag("feature/access")
@Tag("feature/organizations")
@Tag("feature/people")
class ManagedAccountPeopleIntegrationTest extends ManagingOrganizationTestSupport {

    ManagedAccountPeopleIntegrationTest(ApplicationContext context) {
        super(context);
    }

    private static String search(String term) {
        String filter = "contains(object.username, \"" + term + "\")";
        return "&filterBy=" + URLEncoder.encode(filter, StandardCharsets.UTF_8);
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0023:494cM4rc")
    @DisplayName("lists every managed account once, with or without a record or access")
    void shouldListManagedAccounts() {
        UUID admin = this.organization.administrator();
        UUID none = this.person();
        UUID ended = this.person();
        this.joined(this.organization, ended, today().minusDays(9), today().minusDays(8));
        UUID current = this.person();
        this.joined(this.organization, current, today(), null);
        UUID holder = this.person();
        UUID role = this.role(this.organization, unique("reader"));
        assertThat(this.grant(admin, this.organization, holder, role).status()).isEqualTo(200);
        for (UUID person : List.of(none, ended, current, holder)) {
            this.manage(person, this.organization);
        }
        UUID stranger = this.person();

        Answer answer = this.people(this.organization, admin, "&pageSize=100");

        assertThat(this.listedIds(answer)).containsExactlyInAnyOrder(admin, none, ended, current, holder);
        assertThat(total(answer)).isEqualTo(5);
        assertThat(
            this.listedIds(this.people(this.organization, admin, search(this.username(none).substring(7, 20))))
        ).containsExactly(none);
        assertThat(this.listedIds(answer)).doesNotContain(stranger);
        assertThat(
            this.call(this.operator, "PATCH", "/api/v0/users/" + none, Map.of("firstName", "Zephyrine")).status()
        ).isEqualTo(200);
        String byName = URLEncoder.encode("contains(object.firstName, \"phyrin\")", StandardCharsets.UTF_8);
        assertThat(this.listedIds(this.people(this.organization, admin, "&filterBy=" + byName))).containsExactly(none);
        JsonNode account = item(answer, none).path("managedAccount");
        assertThat(account.path("status").asString()).isEqualTo("ACTIVE");
        assertThat(account.path("emails").isArray()).isTrue();
        assertThat(item(answer, admin).path("managedAccount").isNull()).isTrue();
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0024:Wgms81Nj")
    @DisplayName("shows inactive managed accounts read-only and hides deleted ones")
    void shouldShowInactiveReadOnly() {
        UUID admin = this.organization.administrator();
        for (String status : List.of("SUSPENDED", "DISABLED")) {
            UUID person = this.person();
            this.manage(person, this.organization);
            UUID upcoming = this.joined(this.organization, person, today().plusDays(5), null);
            this.makeUnavailable(person, status);

            assertThat(
                item(this.people(this.organization, admin, "&pageSize=100"), person)
                    .path("managedAccount")
                    .path("status")
                    .asString()
            ).isEqualTo(status);
            assertThat(this.person(this.organization, admin, person).status()).isEqualTo(200);
            assertThat(this.join(this.organization, person, today(), null).status()).isEqualTo(404);
            assertThat(this.engage(this.organization, person, "GUEST", today(), null).status()).isEqualTo(404);
            assertThat(
                this.change(
                    this.organization,
                    admin,
                    person,
                    MEMBERSHIPS,
                    upcoming,
                    days(today().plusDays(6), null, 0)
                ).status()
            ).isEqualTo(404);
            assertThat(this.remove(this.organization, admin, person, MEMBERSHIPS, upcoming).status()).isEqualTo(404);
        }
        for (String status : List.of("RETAINED", "TOMBSTONE")) {
            UUID person = this.person();
            this.manage(person, this.organization);
            long before = total(this.people(this.organization, admin, ""));
            this.makeUnavailable(person, status);

            assertThat(total(this.people(this.organization, admin, ""))).isEqualTo(before - 1);
            assertThat(this.person(this.organization, admin, person).status()).isEqualTo(404);
        }
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @DisplayName("shows the access that a suspended or disabled managed account still has")
    void shouldShowAccessOfInactiveAccounts() {
        UUID admin = this.organization.administrator();
        UUID role = this.role(this.organization, unique("reader"));
        for (String status : List.of("SUSPENDED", "DISABLED")) {
            UUID person = this.person();
            this.manage(person, this.organization);
            assertThat(this.grant(admin, this.organization, person, role).status()).isEqualTo(200);
            this.makeUnavailable(person, status);

            JsonNode listed = item(this.people(this.organization, admin, "&pageSize=100"), person);
            assertThat(
                listed
                    .path("roles")
                    .valueStream()
                    .map(entry -> entry.path("id").asString())
            ).containsExactly(role.toString());
        }
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0025:N-9OLyPW")
    @DisplayName("moves the account from one People list to the other with the next request")
    void shouldMoveBetweenOrganizations() {
        UUID person = this.person();
        this.manage(person, this.organization);

        assertThat(
            this.set(this.operator, person, this.otherOrganization.id(), this.organization.id()).status()
        ).isEqualTo(200);

        UUID first = this.viewer(this.organization);
        UUID second = this.viewer(this.otherOrganization);
        assertThat(this.listedIds(this.people(this.organization, first, ""))).doesNotContain(person);
        assertThat(this.person(this.organization, first, person).status()).isEqualTo(404);
        assertThat(this.listedIds(this.people(this.otherOrganization, second, ""))).contains(person);
        assertThat(this.person(this.otherOrganization, second, person).status()).isEqualTo(200);
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0026:i8UMT9nr")
    @DisplayName("shows nothing about managed accounts without the permission to view People there")
    void shouldRequirePermission() {
        UUID person = this.person();
        this.manage(person, this.organization);
        UUID member = this.person();
        this.joined(this.organization, member, today(), null);

        for (UUID viewer : List.of(member, this.otherOrganization.administrator())) {
            assertThat(this.people(this.organization, viewer, "").status()).isEqualTo(403);
            assertThat(this.person(this.organization, viewer, person).status()).isEqualTo(403);
        }
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0027:Ffin81g9")
    @DisplayName("hides a managed account from a viewer whose Deny hides it")
    void shouldObeyObjectDeny() {
        UUID person = this.person();
        this.manage(person, this.organization);
        UUID viewer = this.person();
        this.permit(
            this.organization,
            viewer,
            List.of(
                request(unique("read"), "allow", "GET", PEOPLE + "(/[^/]+)?"),
                object(unique("objects"), "allow", "GET", PEOPLE + "(/[^/]+)?", "true"),
                object(unique("hide"), "deny", "GET", PEOPLE + "(/[^/]+)?", "object.id == \"" + person + "\"")
            )
        );

        assertThat(this.listedIds(this.people(this.organization, viewer, "&pageSize=100"))).doesNotContain(person);
        assertThat(total(this.people(this.organization, viewer, search(this.username(person))))).isZero();
        assertThat(this.person(this.organization, viewer, person).status()).isEqualTo(404);
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0028:UlYJGWd8")
    @DisplayName("shows a managed account in no other Organization and no Project")
    void shouldStayInManagingOrganization() {
        UUID person = this.person();
        Place child = this.organization("child");
        assertThat(
            this.call(
                this.operator,
                "PUT",
                "/api/v0/organizations/" + child.id() + "/parent",
                Map.of("parentId", this.organization.id())
            ).status()
        ).isEqualTo(200);
        this.manage(person, child);
        UUID above = this.person();
        this.manage(above, this.organization);
        UUID below = this.viewer(child);
        assertThat(this.listedIds(this.people(child, below, ""))).doesNotContain(above);
        assertThat(this.person(child, below, above).status()).isEqualTo(404);

        for (Place place : List.of(this.organization, this.otherOrganization)) {
            UUID viewer = this.viewer(place);
            assertThat(this.listedIds(this.people(place, viewer, ""))).doesNotContain(person);
            assertThat(this.person(place, viewer, person).status()).isEqualTo(404);
        }
        UUID member = this.person();
        this.permit(this.project, member, allow(unique("view"), "GET", "/api/v0/project-members(/[^/]+)?"));
        Answer members = this.get(member, this.project.at("project-members"));
        assertThat(members.status()).isEqualTo(200);
        assertThat(this.listedIds(members)).doesNotContain(person);
        assertThat(this.get(member, this.project.at("project-members/" + person)).status()).isEqualTo(404);
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0029:Ja58qFKc")
    @DisplayName("tells another Organization nothing about who manages a person")
    void shouldKeepManagementPrivate() {
        UUID managed = this.person();
        UUID instance = this.person();
        this.joined(this.organization, managed, today(), null);
        this.joined(this.organization, instance, today(), null);
        this.manage(managed, this.otherOrganization);
        UUID admin = this.organization.administrator();

        Answer answer = this.people(this.organization, admin, "&pageSize=100");

        assertThat(item(answer, managed).path("managedAccount").isNull()).isTrue();
        assertThat(answer.json().toString()).doesNotContain(this.otherOrganization.id().toString());
        JsonNode page = this.person(this.organization, admin, managed).data();
        assertThat(page.path("managedAccount").isNull()).isTrue();
        assertThat(page.toString()).doesNotContain(this.otherOrganization.id().toString());
        String filter = URLEncoder.encode(
            "object.managingOrganizationId == \"" + this.otherOrganization.id() + "\"",
            StandardCharsets.UTF_8
        );
        assertThat(this.people(this.organization, admin, "&filterBy=" + filter).status()).isEqualTo(400);
        assertThat(this.people(this.organization, admin, "&sortBy=managingOrganizationId").status()).isEqualTo(400);
        assertThat(Set.of(page.path("userId").asString())).containsExactly(managed.toString());
    }

    /// Returns somebody who may view the people of a place and may neither add nor look anybody up.
    private UUID viewer(Place place) {
        UUID viewer = this.person();
        this.permit(place, viewer, allow(unique("view"), "GET", PEOPLE + "(/[^/]+)?"));
        return viewer;
    }
}
