package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.context.ApplicationContext;

/// Permits and refuses the operations about the people of an Organization, and keeps their history.
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
class OrganizationPeoplePermissionIntegrationTest extends OrganizationPeopleTestSupport {

    OrganizationPeoplePermissionIntegrationTest(ApplicationContext context) {
        super(context);
    }

    enum Permission {
        MEMBERSHIPS("add membership", "change membership", "end membership", "remove membership"),
        ENGAGEMENTS("add engagement", "change engagement", "end engagement", "remove engagement"),
        ACCESS("list access", "change access"),
        LOOKUP("find by username"),
        INSTANCE_PEOPLE("create user", "change user");

        private final List<String> requests;

        Permission(String... requests) {
            this.requests = List.of(requests);
        }
    }

    @ParameterizedTest
    @EnumSource(Permission.class)
    @Tag("requirement:USER-FR-0010")
    @Tag("requirement:USER-FR-0012")
    @Tag("testcase:PEOPLE-TC-0114:Ob4rXw85")
    @DisplayName("allows with each permission only its own operations")
    void shouldAllowOnlyTheOwnOperations(Permission permission) {
        UUID clerk = this.clerk(permission);
        List<String> succeeded = new ArrayList<>();

        this.requests(clerk).forEach((name, request) -> {
            List<@Nullable String> records = this.storedRecords();
            Answer answer = request.get();
            if (answer.status() < 300) {
                succeeded.add(name);
            } else {
                assertThat(answer.status()).as(name).isIn(403, 404);
                assertThat(this.storedRecords()).as(name).isEqualTo(records);
            }
        });

        assertThat(succeeded).containsExactlyInAnyOrderElementsOf(permission.requests);
    }

    private UUID clerk(Permission permission) {
        if (permission == Permission.INSTANCE_PEOPLE) {
            UUID[] ids = Stream.concat(
                allow("users_add", "POST", "/api/v0/users").stream(),
                allow("users_change", "PATCH", "/api/v0/users/[^/]+").stream()
            )
                .map(statement -> this.create(this.instance.administrator(), this.instance, "statements", statement))
                .toArray(UUID[]::new);
            return this.person(this.role(this.instance, unique("registrar"), ids));
        }
        UUID clerk = this.person();
        List<Map<String, Object>> statements = switch (permission) {
            case MEMBERSHIPS -> changing(MEMBERSHIPS);
            case ENGAGEMENTS -> changing(ENGAGEMENTS);
            case ACCESS -> Stream.concat(
                allow("grants_read", "GET", "/api/v0/grants/users").stream(),
                allow("grants_change", "PATCH", "/api/v0/grants/users/[^/]+").stream()
            ).toList();
            default -> allow("people_find", "GET", PEOPLE + "-lookup");
        };
        this.permit(this.organization, clerk, statements);
        return clerk;
    }

    private static List<Map<String, Object>> changing(String kind) {
        String path = PEOPLE + "/[^/]+/" + kind;
        return Stream.of(
            allow(kind + "_add", "POST", path),
            allow(kind + "_change", "PATCH", path + "/[^/]+"),
            allow(kind + "_remove", "DELETE", path + "/[^/]+")
        )
            .flatMap(List::stream)
            .toList();
    }

    /// Every request about one person who has a Current and an Upcoming record of both kinds.
    private Map<String, Supplier<Answer>> requests(UUID by) {
        UUID target = this.person();
        Place place = this.organization;
        UUID membership = this.joined(place, target, today(), today().plusDays(5));
        UUID laterMembership = this.joined(place, target, today().plusDays(20), null);
        UUID engagement = this.engaged(place, target, "GUEST", today(), today().plusDays(5));
        UUID laterEngagement = this.engaged(place, target, "GUEST", today().plusDays(20), null);
        UUID newcomer = this.person();

        Map<String, Supplier<Answer>> requests = new LinkedHashMap<>();
        requests.put("list people", () -> this.people(place, by, ""));
        requests.put("read a person", () -> this.person(place, by, target));
        requests.put("add membership", () -> this.add(place, by, newcomer, MEMBERSHIPS, days(today(), null)));
        requests.put("change membership", () ->
            this.change(place, by, target, MEMBERSHIPS, membership, days(today(), today().plusDays(6), 0))
        );
        requests.put("end membership", () ->
            this.change(place, by, target, MEMBERSHIPS, membership, days(today(), today(), 1))
        );
        requests.put("remove membership", () -> this.remove(place, by, target, MEMBERSHIPS, laterMembership));
        requests.put("add engagement", () ->
            this.add(place, by, newcomer, ENGAGEMENTS, engagement("PARTNER", today(), null))
        );
        requests.put("change engagement", () ->
            this.change(place, by, target, ENGAGEMENTS, engagement, days(today(), today().plusDays(6), 0))
        );
        requests.put("end engagement", () ->
            this.change(place, by, target, ENGAGEMENTS, engagement, days(today(), today(), 1))
        );
        requests.put("remove engagement", () -> this.remove(place, by, target, ENGAGEMENTS, laterEngagement));
        requests.put("find by username", () -> this.lookup(place, by, this.username(target)));
        requests.put("list access", () -> this.get(by, place.at("grants/users")));
        requests.put("change access", () -> this.grant(by, place, target));
        requests.put("create user", () ->
            this.call(
                by,
                "POST",
                "/api/v0/users",
                new CreateUserRequest(unique("new"), Set.of(), "New", "Person", List.of(), List.of())
            )
        );
        requests.put("change user", () ->
            this.call(by, "PATCH", "/api/v0/users/" + target, Map.of("firstName", "Renamed"))
        );
        return requests;
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:PEOPLE-TC-0154:YWMNOB4a")
    @DisplayName("opens somebody with nothing there only for a manager who may list or find them")
    void shouldOpenOnlyFindablePeople() {
        UUID person = this.person();
        UUID hidden = this.person();
        UUID viewer = this.person();
        this.permit(this.organization, viewer, allow("people_read", "GET", PEOPLE + "(/[^/]+)?"));
        UUID finder = this.person();
        List<Map<String, Object>> finding = new ArrayList<>(allow("finder_read", "GET", PEOPLE + "(/[^/]+)?"));
        finding.addAll(allow("people_find", "GET", PEOPLE + "-lookup"));
        String named = "object.username == \"" + this.username(hidden) + "\"";
        finding.add(object("people_find_hidden", "deny", "GET", PEOPLE + "-lookup", named));
        this.permit(this.organization, finder, finding);
        Answer unknown = this.person(this.organization, viewer, UUID.randomUUID());

        assertThat(unknown.status()).isEqualTo(404);
        assertThat(this.person(this.organization, viewer, person).json().path("error")).isEqualTo(
            unknown.json().path("error")
        );
        assertThat(this.person(this.organization, finder, person).status()).isEqualTo(200);
        assertThat(this.person(this.organization, finder, hidden).status()).isEqualTo(404);
        // The installed administrator of the Instance may list People, and reads them here with that permission.
        UUID role = this.role(
            this.organization,
            unique("viewer"),
            allow("viewer_read", "GET", PEOPLE + "(/[^/]+)?")
                .stream()
                .map(statement ->
                    this.create(this.organization.administrator(), this.organization, "statements", statement)
                )
                .toArray(UUID[]::new)
        );
        assertThat(this.grant(this.operator, this.organization, this.administrator, role).status()).isEqualTo(200);
        assertThat(this.person(this.organization, this.administrator, person).status()).isEqualTo(200);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0005")
    @DisplayName("lets a User who may only view the people open the Organization")
    void shouldOpenTheOrganizationForViewingPeople() {
        UUID viewer = this.person();
        assertThat(this.availableTo(viewer)).isEmpty();

        this.permit(this.organization, viewer, allow("people_read", "GET", PEOPLE + "(/[^/]+)?"));

        assertThat(this.availableTo(viewer)).containsExactly("first");
        assertThat(this.get(viewer, this.organization.at("ui-access")).status()).isEqualTo(200);
    }

    private List<String> availableTo(UUID person) {
        Answer answer = this.get(person, "/api/v0/me/organizations");
        assertThat(answer.status()).isEqualTo(200);
        return answer.data().findValuesAsString("key");
    }

    @Test
    @Tag("requirement:USER-FR-0010")
    @Tag("testcase:PEOPLE-TC-0115:7C_lgwVh")
    @DisplayName("does not reach a record through the operations of the other kind")
    void shouldKeepKindsApart() {
        UUID person = this.person();
        UUID admin = this.organization.administrator();
        UUID membership = this.joined(this.organization, person, today().plusDays(9), null);
        UUID engagement = this.engaged(this.organization, person, "GUEST", today().plusDays(9), null);
        List<@Nullable String> records = this.storedRecords();
        Map<String, Object> body = days(today().plusDays(10), null, 0);

        for (var wrong : List.of(Map.entry(ENGAGEMENTS, membership), Map.entry(MEMBERSHIPS, engagement))) {
            String kind = wrong.getKey();
            UUID id = wrong.getValue();
            assertThat(this.change(this.organization, admin, person, kind, id, body).status()).isEqualTo(404);
            assertThat(this.remove(this.organization, admin, person, kind, id).status()).isEqualTo(404);
        }
        assertThat(this.storedRecords()).isEqualTo(records);
    }

    @Test
    @Tag("requirement:USER-AC-0015")
    @Tag("requirement:USER-FR-0010")
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:PEOPLE-TC-0116:nlcQDbze")
    @DisplayName("does not reach a record of another Organization or person")
    void shouldNotReachForeignRecords() {
        UUID person = this.person();
        UUID somebodyElse = this.person();
        UUID elsewhere = this.joined(this.otherOrganization, person, today().plusDays(9), null);
        UUID theirs = this.joined(this.organization, somebodyElse, today().plusDays(9), null);
        this.joined(this.organization, person, today(), today());
        List<@Nullable String> records = this.storedRecords();
        Map<String, Object> body = days(today().plusDays(10), null, 0);

        for (UUID record : List.of(elsewhere, theirs)) {
            assertThat(
                this.change(this.organization, this.operator, person, MEMBERSHIPS, record, body).status()
            ).isEqualTo(404);
            assertThat(this.remove(this.organization, this.operator, person, MEMBERSHIPS, record).status()).isEqualTo(
                404
            );
        }
        assertThat(this.page(this.organization, person).path("memberships").size()).isOne();
        assertThat(this.storedRecords()).isEqualTo(records);
    }

    @Test
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @Tag("requirement:USER-AC-0015")
    @Tag("testcase:PEOPLE-TC-0117:pZJGZIUn")
    @DisplayName("refuses every request without an Organization in which the manager has something")
    void shouldRequireAnOwnOrganization() {
        UUID person = this.person();
        UUID record = this.joined(this.organization, person, today().plusDays(9), null);
        UUID admin = this.organization.administrator();
        List<@Nullable String> records = this.storedRecords();
        UUID unknown = UUID.randomUUID();
        Map<Place, UUID> attempts = new LinkedHashMap<>();
        attempts.put(new Place(this.instance.scope(), "?page=1", admin), admin);
        attempts.put(new Place(this.organization.scope(), "?organizationId=" + unknown, admin), admin);
        attempts.put(this.project, this.project.administrator());
        attempts.put(this.otherOrganization, admin);

        attempts.forEach((place, by) ->
            assertThat(this.everyRequest(place, by, person, record))
                .as(place.query())
                .containsOnly(403)
        );
        assertThat(this.storedRecords()).isEqualTo(records);
    }

    @Test
    @Tag("requirement:USER-AC-0015")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @Tag("testcase:PEOPLE-TC-0118:2BBOi6Rd")
    @DisplayName("gives no right over the records of a parent or child Organization")
    void shouldNotInheritBetweenOrganizations() {
        Place child = this.organization("child");
        String path = "/api/v0/organizations/" + child.id() + "/parent";
        assertThat(
            this.call(this.operator, "PUT", path, Map.of("parentId", this.organization.id())).status()
        ).isEqualTo(200);
        UUID person = this.person();
        UUID above = this.joined(this.organization, person, today().plusDays(9), null);
        UUID below = this.joined(child, person, today().plusDays(9), null);
        List<@Nullable String> records = this.storedRecords();

        assertThat(this.everyRequest(child, this.organization.administrator(), person, below)).containsOnly(403);
        assertThat(this.everyRequest(this.organization, child.administrator(), person, above)).containsOnly(403);
        assertThat(this.storedRecords()).isEqualTo(records);
    }

    /// Returns the status of every operation about memberships and engagements.
    private List<Integer> everyRequest(Place place, UUID by, UUID person, UUID record) {
        return Stream.of(
            this.people(place, by, ""),
            this.person(place, by, person),
            this.lookup(place, by, this.username(person)),
            this.add(place, by, person, MEMBERSHIPS, days(today(), today())),
            this.add(place, by, person, ENGAGEMENTS, engagement("GUEST", today(), null)),
            this.change(place, by, person, MEMBERSHIPS, record, days(today().plusDays(10), null, 0)),
            this.remove(place, by, person, MEMBERSHIPS, record)
        )
            .map(Answer::status)
            .toList();
    }

    @Test
    @Tag("requirement:USER-FR-0010")
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("testcase:PEOPLE-TC-0119:Q7FvsLOJ")
    @DisplayName("only reads the records of an archived Organization until it is restored")
    void shouldOnlyReadArchivedOrganization() {
        UUID person = this.person();
        UUID admin = this.organization.administrator();
        UUID current = this.joined(this.organization, person, today(), null);
        UUID upcoming = this.engaged(this.organization, person, "GUEST", today().plusDays(9), null);
        List<@Nullable String> records = this.storedRecords();
        this.archiving("archive");

        assertThat(this.person(this.organization, admin, person).status()).isEqualTo(200);
        for (UUID by : List.of(admin, this.operator)) {
            assertThat(
                List.of(
                    this.add(this.organization, by, person, ENGAGEMENTS, engagement("PARTNER", today(), null)).status(),
                    this.change(
                        this.organization,
                        by,
                        person,
                        MEMBERSHIPS,
                        current,
                        days(today(), today(), 0)
                    ).status(),
                    this.remove(this.organization, by, person, ENGAGEMENTS, upcoming).status()
                )
            ).allSatisfy(status -> assertThat(status).isIn(403, 409));
        }
        assertThat(this.storedRecords()).isEqualTo(records);

        this.archiving("restore");
        stored(this.change(this.organization, admin, person, MEMBERSHIPS, current, days(today(), today(), 0)));
        assertThat(this.remove(this.organization, admin, person, ENGAGEMENTS, upcoming).status()).isEqualTo(200);
    }

    private void archiving(String action) {
        String path = "/api/v0/organizations/" + this.organization.id() + "/" + action;
        assertThat(this.call(this.operator, "POST", path, null).status()).isEqualTo(200);
    }

    @Test
    @Tag("requirement:USER-FR-0010")
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("testcase:PEOPLE-TC-0120:GdhZ4SLT")
    @DisplayName("keeps a change completely or refuses it while the Organization is being archived")
    void shouldNotHalfSaveWhileArchiving() {
        for (int attempt = 0; attempt < 6; attempt++) {
            UUID person = this.person();
            List<Answer> answers = atOnce(
                List.of(
                    () -> this.join(this.organization, person, today(), null),
                    () ->
                        this.call(
                            this.operator,
                            "POST",
                            "/api/v0/organizations/" + this.organization.id() + "/archive",
                            null
                        )
                )
            );

            assertThat(answers.getLast().status()).isEqualTo(200);
            int status = answers.getFirst().status();
            assertThat(status).isIn(200, 403, 409);
            assertThat(this.history(person)).hasSize(status == 200 ? 1 : 0);
            assertThat(this.storedRecords())
                .filteredOn(record -> String.valueOf(record).contains(person.toString()))
                .hasSize(status == 200 ? 1 : 0);
            this.archiving("restore");
        }
    }

    @Test
    @Tag("requirement:USER-FR-0010")
    @Tag("requirement:AUDIT-FR-0004")
    @Tag("testcase:PEOPLE-TC-0121:aK6KSICL")
    @DisplayName("records one history entry for each change and none for a refused or unchanged one")
    void shouldRecordEachChangeOnce() {
        UUID person = this.person();
        UUID admin = this.organization.administrator();
        LocalDate day = today().plusDays(9);

        UUID record = this.joined(this.organization, person, day, null);
        stored(this.change(this.organization, admin, person, MEMBERSHIPS, record, days(day, day.plusDays(9), 0)));
        stored(this.change(this.organization, admin, person, MEMBERSHIPS, record, days(day, day.plusDays(9), 1)));
        assertThat(this.join(this.organization, person, day, null).status()).isEqualTo(409);
        stored(this.change(this.organization, admin, person, MEMBERSHIPS, record, days(day, day, 1)));
        assertThat(this.remove(this.organization, admin, person, MEMBERSHIPS, record).status()).isEqualTo(200);

        List<String> history = this.history(person);
        assertThat(history)
            .hasSize(4)
            .allSatisfy(entry ->
                assertThat(entry)
                    .startsWith(admin + " ")
                    .contains(this.organization.id().toString(), "affiliation.membership", day.toString())
            );
    }

    @Test
    @Tag("requirement:USER-FR-0010")
    @Tag("requirement:AUDIT-AC-0001")
    @Tag("testcase:PEOPLE-TC-0122:sGpOSi2I")
    @DisplayName("changes no record when its history cannot be written")
    void shouldNotChangeWithoutHistory() throws Exception {
        UUID person = this.person();
        UUID admin = this.organization.administrator();
        UUID record = this.joined(this.organization, person, today().plusDays(9), null);
        List<@Nullable String> records = this.storedRecords();

        try (AutoCloseable broken = this.failingHistory()) {
            assertThat(this.engage(this.organization, person, "GUEST", today(), null).status()).isEqualTo(500);
            assertThat(
                this.change(
                    this.organization,
                    admin,
                    person,
                    MEMBERSHIPS,
                    record,
                    days(today().plusDays(10), null, 0)
                ).status()
            ).isEqualTo(500);
            assertThat(this.remove(this.organization, admin, person, MEMBERSHIPS, record).status()).isEqualTo(500);
        }
        assertThat(this.storedRecords()).isEqualTo(records);
    }
}
