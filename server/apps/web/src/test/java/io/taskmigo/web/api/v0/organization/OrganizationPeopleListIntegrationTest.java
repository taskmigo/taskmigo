package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/// Lists, reads and finds the people of an Organization.
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
class OrganizationPeopleListIntegrationTest extends OrganizationPeopleTestSupport {

    OrganizationPeopleListIntegrationTest(ApplicationContext context) {
        super(context);
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:PEOPLE-TC-0127:Opwf8f9m")
    @DisplayName("lists each person with a record or access there once, and nobody else")
    void shouldListEachPersonOnce() {
        UUID admin = this.organization.administrator();
        UUID upcoming = this.person();
        this.joined(this.organization, upcoming, today().plusDays(9), null);
        UUID ended = this.person();
        this.engaged(this.organization, ended, "GUEST", today().minusDays(9), today().minusDays(8));
        UUID role = this.role(this.organization, unique("reader"));
        UUID holder = this.person();
        assertThat(this.grant(admin, this.organization, holder, role).status()).isEqualTo(200);
        UUID group = this.group(this.organization, unique("team"));
        UUID member = this.person();
        this.addToGroup(member, group);
        UUID both = this.person();
        assertThat(this.grant(admin, this.organization, both, role).status()).isEqualTo(200);
        this.joined(this.organization, both, today(), null);
        this.engaged(this.organization, both, "PARTNER", today(), null);
        this.person();

        List<UUID> all = new ArrayList<>();
        for (int page = 1; page <= 3; page++) {
            Answer answer = this.people(this.organization, admin, "&pageSize=2&page=" + page);
            all.addAll(this.listedIds(answer));
            assertThat(total(answer)).isEqualTo(6);
        }

        assertThat(all).containsExactlyInAnyOrder(admin, upcoming, ended, holder, member, both);
    }

    @Test
    @Tag("requirement:USER-UI-0008")
    @DisplayName("sums up each person's memberships and the engagements that are current")
    void shouldSummarizeRecords() {
        UUID back = this.person();
        this.joined(this.organization, back, today().minusDays(9), today().minusDays(8));
        this.joined(this.organization, back, today().plusDays(9), null);
        this.engaged(this.organization, back, "EMPLOYEE", today().plusDays(9), null);
        UUID former = this.person();
        this.joined(this.organization, former, today().minusDays(9), today().minusDays(8));
        this.engaged(this.organization, former, "EMPLOYEE", today().minusDays(9), today().minusDays(8));
        this.engaged(this.organization, former, "PARTNER", today(), null);
        UUID admin = this.organization.administrator();

        JsonNode returning = this.listed(this.organization, admin, back);
        JsonNode left = this.listed(this.organization, admin, former);

        assertThat(returning.path("membership").asString()).isEqualTo("UPCOMING");
        assertThat(returning.path("engagements").size()).isZero();
        assertThat(left.path("membership").asString()).isEqualTo("ENDED");
        assertThat(left.path("engagements").valueStream().map(JsonNode::asString)).containsExactly("PARTNER");
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @DisplayName("leaves out people who only have access in a Project")
    @Tag("testcase:PEOPLE-TC-0159:ifTy-Nbx")
    void shouldLeaveOutPeopleWithAccessInProjectOnly() {
        UUID admin = this.organization.administrator();
        UUID role = this.role(this.project, unique("reader"));
        UUID group = this.group(this.project, unique("team"), role);
        UUID holder = this.person();
        assertThat(this.grant(this.project.administrator(), this.project, holder, role).status()).isEqualTo(200);
        assertThat(
            this.call(
                this.project.administrator(),
                "PATCH",
                this.project.at("grants/users/" + holder),
                Map.of("roleIds", List.of(role), "groupIds", List.of(group))
            ).status()
        ).isEqualTo(200);

        Answer answer = this.people(this.organization, admin, "&pageSize=100");

        assertThat(this.listedIds(answer)).containsExactly(admin);
        assertThat(total(answer)).isOne();
    }

    private void addToGroup(UUID person, UUID group) {
        assertThat(
            this.call(
                this.operator,
                "PATCH",
                this.organization.at("grants/users/" + person),
                Map.of("groupIds", List.of(group))
            ).status()
        ).isEqualTo(200);
    }

    private static long total(Answer answer) {
        return answer.json().path("meta").path("pagination").path("offset").path("totalItems").asLong();
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:PEOPLE-TC-0128:OwZifALB")
    @DisplayName("leaves out people who are not active")
    void shouldLeaveOutInactivePeople() {
        List<UUID> inactive = Stream.of("SUSPENDED", "DISABLED", "RETAINED")
            .map(status -> {
                UUID person = this.person();
                this.joined(this.organization, person, today(), null);
                this.makeUnavailable(person, status);
                return person;
            })
            .toList();

        Answer answer = this.people(this.organization, this.organization.administrator(), "&pageSize=100");

        assertThat(this.listedIds(answer)).containsExactly(this.organization.administrator());
        assertThat(total(answer)).isOne();
        assertThat(this.storedRecords()).hasSize(inactive.size());
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:PEOPLE-TC-0129:MBvoROeE")
    @DisplayName("tells a viewer who may not list access nothing about who only has access")
    void shouldHideAccessFromOtherViewers() {
        UUID viewer = this.person();
        this.permit(this.organization, viewer, allow("people_read", "GET", PEOPLE + "(/[^/]+)?"));
        UUID recorded = this.person();
        this.joined(this.organization, recorded, today(), null);
        UUID holder = this.person();
        UUID role = this.role(this.organization, unique("reader"));
        assertThat(this.grant(this.operator, this.organization, holder, role).status()).isEqualTo(200);
        assertThat(this.grant(this.operator, this.organization, recorded, role).status()).isEqualTo(200);

        Answer answer = this.people(this.organization, viewer, "&pageSize=100");

        assertThat(this.listedIds(answer)).containsExactly(recorded);
        assertThat(total(answer)).isOne();
        assertThat(answer.data().get(0).path("roles").isArray()).isFalse();
        assertThat(answer.data().get(0).path("groups").isArray()).isFalse();
        assertThat(total(this.people(this.organization, viewer, search("username", this.username(holder))))).isZero();
        assertThat(this.person(this.organization, viewer, holder).status()).isEqualTo(404);
    }

    private static String search(String field, String term) {
        String filter = "contains(object." + field + ", \"" + term + "\")";
        return "&filterBy=" + URLEncoder.encode(filter, StandardCharsets.UTF_8);
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("requirement:USER-AC-0015")
    @Tag("testcase:PEOPLE-TC-0130:MPUeAlQL")
    @DisplayName("shows nothing that a person has outside the Organization")
    void shouldShowOnlyOwnRecords() {
        Place child = this.organization("child");
        String parent = "/api/v0/organizations/" + child.id() + "/parent";
        assertThat(
            this.call(this.operator, "PUT", parent, Map.of("parentId", this.organization.id())).status()
        ).isEqualTo(200);
        UUID here = this.person();
        this.engaged(this.organization, here, "GUEST", today(), null);
        UUID away = this.person();
        for (Place place : List.of(this.otherOrganization, child)) {
            this.joined(place, here, today(), null);
            this.joined(place, away, today(), null);
            UUID role = this.role(place, unique("reader"));
            assertThat(this.grant(this.operator, place, here, role).status()).isEqualTo(200);
        }
        UUID admin = this.organization.administrator();

        Answer answer = this.people(this.organization, admin, "&pageSize=100");

        assertThat(this.listedIds(answer)).containsExactlyInAnyOrder(admin, here);
        assertThat(total(answer)).isEqualTo(2);
        JsonNode listed = this.listed(this.organization, admin, here);
        assertThat(listed.path("membership").isMissingNode() || listed.path("membership").isNull()).isTrue();
        assertThat(listed.path("roles").size()).isZero();
        JsonNode page = this.page(this.organization, here);
        assertThat(page.path("memberships").size()).isZero();
        assertThat(page.path("engagements").size()).isOne();
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:PEOPLE-TC-0131:LmbuenvX")
    @DisplayName("searches by part of a username or name and reads wildcards as text")
    void shouldSearchAsText() {
        UUID percent = this.named("fifty%off-" + UUID.randomUUID(), "Ada", "Percent");
        UUID score = this.named("snake_case-" + UUID.randomUUID(), "Grace", "Under");
        UUID plain = this.named("snakeXcase-" + UUID.randomUUID(), "Alan", "Plain");
        for (UUID person : List.of(percent, score, plain)) {
            this.joined(this.organization, person, today(), null);
        }

        assertThat(this.found("username", "%")).containsExactly(percent);
        assertThat(this.found("username", "_")).containsExactly(score);
        assertThat(this.found("username", "snake")).containsExactlyInAnyOrder(score, plain);
        assertThat(this.found("lastName", "Plai")).containsExactly(plain);
        assertThat(this.found("firstName", "rac")).containsExactly(score);
    }

    private UUID named(String username, String firstName, String lastName) {
        return this.api()
            .users()
            .create(new CreateUserRequest(username, Set.of(), firstName, lastName, List.of(), List.of()));
    }

    private List<UUID> found(String field, String term) {
        Answer answer = this.people(this.organization, this.organization.administrator(), search(field, term));
        List<UUID> ids = this.listedIds(answer);
        assertThat(total(answer)).isEqualTo(ids.size());
        return ids;
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:PEOPLE-TC-0132:nn6INDD7")
    @DisplayName("shows every record of a person, newest first")
    void shouldShowEveryRecord() {
        UUID person = this.person();
        LocalDate first = today().minusDays(400);
        for (int index = 0; index < 105; index++) {
            this.jdbc.update(
                """
                insert into organization_affiliations
                (id, organization_id, user_id, affiliation_type, start_date, end_date, created_at, version)
                values (?, ?, ?, 'MEMBERSHIP', ?, ?, now(), 0)
                """,
                UUID.randomUUID(),
                this.organization.id(),
                person,
                first.plusDays(index),
                first.plusDays(index)
            );
        }

        List<String> starts = this.page(this.organization, person)
            .path("memberships")
            .valueStream()
            .map(item -> item.path("startDate").asString())
            .toList();

        assertThat(starts).hasSize(105).isSortedAccordingTo(java.util.Comparator.reverseOrder());
    }

    @Test
    @Tag("requirement:USER-FR-0012")
    @Tag("requirement:USER-AC-0018")
    @Tag("testcase:PEOPLE-TC-0137:XKxMXuY9")
    @DisplayName("finds a person by their exact username only")
    void shouldFindByExactUsername() {
        UUID admin = this.organization.administrator();
        String username = "exact-" + UUID.randomUUID();
        UUID person = this.api()
            .users()
            .create(
                new CreateUserRequest(
                    username,
                    Set.of(username + "@example.test"),
                    "Exact",
                    "Match",
                    List.of(),
                    List.of()
                )
            );

        Answer found = this.lookup(this.organization, admin, "  " + username + " ");

        assertThat(found.status()).isEqualTo(200);
        assertThat(found.data().path("userId").asString()).isEqualTo(person.toString());
        for (String other : List.of(
            username.substring(0, username.length() - 1),
            "Exact",
            "Exact Match",
            username + "@example.test",
            "exact-%",
            "exact-*"
        )) {
            assertThat(this.lookup(this.organization, admin, other).status())
                .as(other)
                .isEqualTo(404);
        }
    }

    @Test
    @Tag("requirement:USER-FR-0012")
    @Tag("requirement:USER-AC-0018")
    @Tag("testcase:PEOPLE-TC-0138:Cb47VnLy")
    @DisplayName("answers every person who cannot be found the same way")
    void shouldAnswerEveryMissingPersonAlike() {
        UUID finder = this.person();
        UUID hidden = this.person();
        List<Map<String, Object>> statements = new ArrayList<>(allow("people_find", "GET", PEOPLE + "-lookup"));
        statements.add(
            object(
                "people_find_hidden",
                "deny",
                "GET",
                PEOPLE + "-lookup",
                "object.username == \"" + this.username(hidden) + "\""
            )
        );
        this.permit(this.organization, finder, statements);
        assertThat(this.lookup(this.organization, finder, this.username(this.person())).status()).isEqualTo(200);
        List<String> usernames = new ArrayList<>(List.of(this.username(hidden), "system"));
        for (String status : List.of("SUSPENDED", "DISABLED", "RETAINED", "TOMBSTONE")) {
            UUID person = this.person();
            usernames.add(this.username(person));
            this.makeUnavailable(person, status);
        }

        Reply unknown = this.reply(finder, unique("nobody"));

        assertThat(unknown.status()).isEqualTo(404);
        for (String username : usernames) {
            assertThat(this.reply(finder, username)).as(username).isEqualTo(unknown);
        }
    }

    /// An answer without what differs between any two requests.
    private record Reply(int status, Map<String, List<String>> headers, JsonNode body) {}

    private Reply reply(UUID by, String username) {
        String path = this.organization.at("organization-people-lookup") + "&username=" + username;
        try {
            HttpResponse<String> response = HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + this.port() + path))
                    .header("Authorization", "Bearer " + this.token(by))
                    .build(),
                HttpResponse.BodyHandlers.ofString()
            );
            Map<String, List<String>> headers = new TreeMap<>(response.headers().map());
            headers.keySet().removeAll(List.of("date", "x-request-id", "content-length"));
            ObjectNode body = (ObjectNode) JSON.readTree(response.body());
            body.remove("meta");
            return new Reply(response.statusCode(), headers, body);
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }

    @Test
    @Tag("requirement:USER-FR-0012")
    @Tag("requirement:USER-AC-0018")
    @Tag("testcase:PEOPLE-TC-0139:hslY5WDq")
    @DisplayName("stores nothing about a person who is only found")
    void shouldStoreNothingOnLookup() {
        UUID person = this.person();
        String username = this.username(person);
        List<@Nullable String> before = this.counts(person);

        assertThat(this.lookup(this.organization, this.organization.administrator(), username).status()).isEqualTo(200);

        assertThat(this.counts(person)).isEqualTo(before);
    }

    private List<@Nullable String> counts(UUID person) {
        List<@Nullable String> counts = new ArrayList<>(this.stored());
        counts.addAll(this.storedRecords());
        counts.add(Objects.requireNonNull(this.jdbc.queryForObject("select count(*)::text from users", String.class)));
        counts.add(
            this.jdbc.queryForObject(
                "select count(*)::text from audit_logs where entity_id = ?",
                String.class,
                person.toString()
            )
        );
        return counts;
    }
}
