package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.context.ApplicationContext;
import tools.jackson.databind.JsonNode;

/// Records memberships and engagements through the API: their days, their history and their separation from access.
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
class OrganizationPeopleIntegrationTest extends OrganizationPeopleTestSupport {

    OrganizationPeopleIntegrationTest(ApplicationContext context) {
        super(context);
    }

    @Test
    @Tag("requirement:USER-BR-0006")
    @Tag("requirement:USER-AC-0014")
    @Tag("testcase:PEOPLE-TC-0098:YZbo_Bfu")
    @DisplayName("changes nobody's access when a record is added, changed, ended or removed")
    void shouldLeaveAccessUnchanged() {
        UUID person = this.person();
        UUID read = this.create(
            this.organization.administrator(),
            this.organization,
            "statements",
            request("roles_read", "allow", "GET", "/api/v0/roles")
        );
        UUID reader = this.role(this.organization, unique("reader"), read);
        assertThat(this.grant(this.operator, this.organization, person, reader).status()).isEqualTo(200);
        List<@Nullable String> access = this.stored();
        List<Integer> answered = this.answers(person);

        UUID membership = this.joined(this.organization, person, today(), null);
        UUID engagement = this.engaged(this.organization, person, "PARTNER", today().plusDays(5), null);
        assertThat(this.answers(person)).isEqualTo(answered);
        UUID admin = this.organization.administrator();
        stored(this.change(this.organization, admin, person, MEMBERSHIPS, membership, days(today(), today(), 0)));
        assertThat(this.remove(this.organization, admin, person, ENGAGEMENTS, engagement).status()).isEqualTo(200);

        assertThat(this.answers(person)).isEqualTo(answered);
        assertThat(this.stored()).isEqualTo(access);
    }

    private List<Integer> answers(UUID person) {
        return List.of("roles", "groups", "statements", "organization-people", "grants/users")
            .stream()
            .map(path -> this.get(person, this.organization.at(path)).status())
            .toList();
    }

    @Test
    @Tag("requirement:USER-BR-0006")
    @Tag("requirement:USER-AC-0014")
    @Tag("testcase:PEOPLE-TC-0099:a2FthF1-")
    @DisplayName("lists a contractor without membership, who is an employee elsewhere")
    void shouldListEngagementWithoutMembership() {
        UUID person = this.person();
        this.engaged(this.organization, person, "CONTRACTOR", today(), null);
        this.engaged(this.otherOrganization, person, "EMPLOYEE", today(), null);

        JsonNode listed = this.listed(this.organization, this.organization.administrator(), person);

        assertThat(listed.path("membership").isMissingNode() || listed.path("membership").isNull()).isTrue();
        assertThat(listed.path("engagements").valueStream().map(JsonNode::asString)).containsExactly("CONTRACTOR");
    }

    @Test
    @Tag("requirement:USER-BR-0006")
    @Tag("requirement:USER-AC-0015")
    @Tag("testcase:PEOPLE-TC-0100:WclaaETy")
    @DisplayName("records nothing by itself")
    void shouldInferNoRecord() {
        UUID person = this.person();
        Place child = this.organization("child");
        this.move(child, this.organization.id());
        UUID reader = this.role(this.organization, unique("reader"));
        UUID group = this.group(this.organization, unique("team"), reader);
        assertThat(
            this.call(
                this.operator,
                "PATCH",
                this.organization.at("grants/users/" + person),
                Map.of("roleIds", List.of(reader), "groupIds", List.of(group))
            ).status()
        ).isEqualTo(200);
        assertThat(this.storedRecords()).noneMatch(record -> String.valueOf(record).contains(person.toString()));
        for (UUID administrator : List.of(this.organization.administrator(), this.project.administrator())) {
            assertThat(this.storedRecords()).noneMatch(record ->
                String.valueOf(record).contains(administrator.toString())
            );
        }

        this.joined(child, person, today(), null);
        this.engaged(this.otherOrganization, person, "GUEST", today(), null);

        JsonNode page = this.page(this.organization, person);
        assertThat(page.path("memberships").size()).isZero();
        assertThat(page.path("engagements").size()).isZero();
        assertThat(this.storedRecords())
            .filteredOn(record -> String.valueOf(record).contains(person.toString()))
            .hasSize(2);
    }

    @Test
    @Tag("requirement:USER-BR-0006")
    @Tag("requirement:USER-AC-0015")
    @Tag("testcase:PEOPLE-TC-0101:WwjA3d_3")
    @DisplayName("keeps the records of each Organization when one ends and another moves")
    void shouldKeepOrganizationsApart() {
        UUID person = this.person();
        UUID first = this.joined(this.organization, person, today().minusDays(9), null);
        this.joined(this.otherOrganization, person, today().minusDays(9), null);

        stored(
            this.change(
                this.organization,
                this.organization.administrator(),
                person,
                MEMBERSHIPS,
                first,
                days(today().minusDays(9), today().minusDays(1), 0)
            )
        );
        JsonNode other = this.page(this.otherOrganization, person).path("memberships");
        assertThat(other.get(0).path("state").asString()).isEqualTo("CURRENT");

        List<@Nullable String> records = this.storedRecords();
        this.move(this.otherOrganization, this.organization.id());
        assertThat(this.storedRecords()).isEqualTo(records);
    }

    private void move(Place organization, UUID parent) {
        String path = "/api/v0/organizations/" + organization.id() + "/parent";
        assertThat(this.call(this.operator, "PUT", path, Map.of("parentId", parent)).status()).isEqualTo(200);
    }

    @ParameterizedTest
    @CsvSource(
        textBlock = """
        ,             2026-12-01
        2026-02-30,
        2027-03-02,   2027-03-01
        """
    )
    @Tag("requirement:USER-BR-0007")
    @Tag("requirement:USER-FR-0010")
    @Tag("testcase:PEOPLE-TC-0103:5w8ij8IX")
    @DisplayName("refuses a missing, impossible or reversed date when adding and changing")
    void shouldRefuseImpossibleDates(@Nullable String start, @Nullable String end) {
        UUID person = this.person();
        UUID admin = this.organization.administrator();
        LocalDate day = today().plusDays(40);
        UUID record = this.joined(this.organization, person, day, day);
        List<@Nullable String> records = this.storedRecords();
        Map<String, Object> body = new HashMap<>();
        if (start != null) {
            body.put("startDate", start);
        }
        if (end != null) {
            body.put("endDate", end);
        }

        assertThat(this.add(this.organization, admin, person, MEMBERSHIPS, body).status()).isIn(400, 422);
        body.put("version", 0);
        assertThat(this.change(this.organization, admin, person, MEMBERSHIPS, record, body).status()).isIn(400, 422);

        assertThat(this.storedRecords()).isEqualTo(records);
        assertThat(this.history(person)).hasSize(1);
    }

    @ParameterizedTest
    @CsvSource(
        nullValues = "-",
        textBlock = """
        MEMBERSHIP, 2026-03-01, 2026-06-30, MEMBERSHIP, 2026-06-30, -,          409
        MEMBERSHIP, 2026-03-01, 2026-06-30, MEMBERSHIP, 2026-07-01, -,          200
        MEMBERSHIP, 2026-03-01, 2026-06-30, MEMBERSHIP, 2026-01-01, 2026-03-01, 409
        MEMBERSHIP, 2026-03-01, 2026-06-30, MEMBERSHIP, 2026-01-01, 2026-02-28, 200
        MEMBERSHIP, 2026-03-01, 2026-06-30, MEMBERSHIP, 2026-04-01, 2026-04-30, 409
        MEMBERSHIP, 2026-03-01, 2026-06-30, MEMBERSHIP, 2026-01-01, -,          409
        MEMBERSHIP, 2026-03-01, -,          MEMBERSHIP, 2030-01-01, -,          409
        CONTRACTOR, 2026-03-01, -,          CONTRACTOR, 2026-04-01, -,          409
        CONTRACTOR, 2026-03-01, -,          EMPLOYEE,   2026-04-01, -,          200
        CONTRACTOR, 2026-03-01, -,          MEMBERSHIP, 2026-04-01, -,          200
        """
    )
    @Tag("requirement:USER-BR-0007")
    @Tag("requirement:USER-AC-0016")
    @Tag("testcase:PEOPLE-TC-0104:YCAmx57U")
    @DisplayName("refuses a shared day within one type and accepts a touching record")
    void shouldRefuseSharedDays(
        String existing,
        String from,
        @Nullable String to,
        String added,
        String start,
        @Nullable String end,
        int status
    ) {
        UUID person = this.person();
        stored(this.record(person, existing, from, to));
        List<@Nullable String> records = this.storedRecords();

        assertThat(this.record(person, added, start, end).status()).isEqualTo(status);

        if (status != 200) {
            assertThat(this.storedRecords()).isEqualTo(records);
            assertThat(this.history(person)).hasSize(1);
        }
    }

    private Answer record(UUID person, String type, String start, @Nullable String end) {
        return type.equals("MEMBERSHIP")
            ? this.join(this.organization, person, start, end)
            : this.engage(this.organization, person, type, start, end);
    }

    @Test
    @Tag("requirement:USER-BR-0007")
    @Tag("requirement:USER-FR-0010")
    @Tag("testcase:PEOPLE-TC-0105:cLJUSR8_")
    @DisplayName("checks changed dates against the other records only")
    void shouldCheckChangedDates() {
        UUID person = this.person();
        UUID admin = this.organization.administrator();
        LocalDate day = today().plusDays(10);
        UUID first = this.joined(this.organization, person, day, day.plusDays(5));
        this.joined(this.organization, person, day.plusDays(10), day.plusDays(15));
        List<@Nullable String> records = this.storedRecords();

        Map<String, Object> overlapping = days(day, day.plusDays(10), 0);
        assertThat(this.change(this.organization, admin, person, MEMBERSHIPS, first, overlapping).status()).isEqualTo(
            409
        );
        assertThat(this.storedRecords()).isEqualTo(records);
        Map<String, Object> shifted = days(day.plusDays(2), day.plusDays(9), 0);
        stored(this.change(this.organization, admin, person, MEMBERSHIPS, first, shifted));
    }

    @ParameterizedTest
    @CsvSource({ "TWO_MEMBERSHIPS", "TWO_GUESTS", "OPEN_AND_ADD", "END_AND_START" })
    @Tag("requirement:USER-AC-0016")
    @Tag("requirement:USER-FR-0010")
    @Tag("testcase:PEOPLE-TC-0106:yDWO9qGG")
    @DisplayName("never leaves a shared day when two changes arrive at once")
    void shouldNotShareDaysWhenChangedAtOnce(String scenario) {
        for (int attempt = 0; attempt < 5; attempt++) {
            UUID person = this.person();
            List<Callable<Answer>> requests = this.competing(scenario, person);
            int records = this.page(this.organization, person).path("memberships").size();
            int before = this.history(person).size();

            List<Answer> answers = atOnce(requests);

            assertThat(this.sharedDays(person)).isZero();
            assertThat(answers).allSatisfy(answer -> assertThat(answer.status()).isIn(200, 409));
            int succeeded = (int) answers
                .stream()
                .filter(answer -> answer.status() == 200)
                .count();
            assertThat(succeeded).isPositive();
            assertThat(this.history(person)).hasSize(before + succeeded);
            assertThat(this.storedRecords())
                .filteredOn(record -> String.valueOf(record).contains(person.toString()))
                .hasSizeBetween(records, records + succeeded);
        }
    }

    private List<Callable<Answer>> competing(String scenario, UUID person) {
        Place place = this.organization;
        UUID admin = place.administrator();
        LocalDate march = LocalDate.of(today().getYear() + 1, 3, 1);
        return switch (scenario) {
            case "TWO_MEMBERSHIPS" -> List.of(
                () -> this.join(place, person, march, null),
                () -> this.join(place, person, march.plusMonths(1), null)
            );
            case "TWO_GUESTS" -> List.of(
                () -> this.engage(place, person, "GUEST", march, null),
                () -> this.engage(place, person, "GUEST", march.plusMonths(1), null)
            );
            case "OPEN_AND_ADD" -> {
                UUID open = this.joined(place, person, today(), march.plusDays(30));
                yield List.of(
                    () -> this.change(place, admin, person, MEMBERSHIPS, open, days(today(), null, 0)),
                    () -> this.join(place, person, march.plusMonths(1), null)
                );
            }
            default -> {
                UUID first = this.joined(place, person, today(), march.plusDays(30));
                UUID second = this.joined(place, person, march.plusMonths(2), march.plusMonths(3));
                Map<String, Object> later = days(today(), march.plusMonths(1).plusDays(29), 0);
                Map<String, Object> earlier = days(march.plusMonths(1).plusDays(14), march.plusMonths(3), 0);
                yield List.of(
                    () -> this.change(place, admin, person, MEMBERSHIPS, first, later),
                    () -> this.change(place, admin, person, MEMBERSHIPS, second, earlier)
                );
            }
        };
    }

    @Test
    @Tag("requirement:USER-BR-0007")
    @Tag("requirement:USER-AC-0016")
    @Tag("testcase:PEOPLE-TC-0107:eg2mAvp3")
    @DisplayName("accepts engagements of different types added at once")
    void shouldAcceptDifferentTypesAtOnce() {
        for (int attempt = 0; attempt < 5; attempt++) {
            UUID person = this.person();

            List<Answer> answers = atOnce(
                List.of(
                    () -> this.engage(this.organization, person, "EMPLOYEE", today(), null),
                    () -> this.engage(this.organization, person, "PARTNER", today(), null)
                )
            );

            assertThat(answers).extracting(Answer::status).containsExactly(200, 200);
        }
    }

    @Test
    @Tag("requirement:USER-BR-0007")
    @Tag("requirement:USER-FR-0010")
    @Tag("testcase:PEOPLE-TC-0108:DR4Bu0wX")
    @DisplayName("removes a record only until its start date has come")
    void shouldRemoveOnlyUpcomingRecords() {
        UUID person = this.person();
        UUID admin = this.organization.administrator();
        UUID kept = this.joined(this.organization, person, today().plusDays(1), null);
        UUID removed = this.engaged(this.organization, person, "GUEST", today().plusDays(1), null);
        assertThat(this.remove(this.organization, admin, person, ENGAGEMENTS, removed).status()).isEqualTo(200);

        // Stands for the start date having come since the page was opened.
        this.jdbc.update("update organization_affiliations set start_date = ? where id = ?", today(), kept);
        List<@Nullable String> records = this.storedRecords();
        List<String> history = this.history(person);

        assertThat(this.remove(this.organization, admin, person, MEMBERSHIPS, kept).status()).isEqualTo(409);
        assertThat(this.storedRecords()).isEqualTo(records);
        assertThat(this.history(person)).isEqualTo(history);
    }

    @Test
    @Tag("requirement:USER-BR-0006")
    @Tag("requirement:USER-FR-0010")
    @Tag("testcase:PEOPLE-TC-0109:K8Qz20b0")
    @DisplayName("keeps the type of an engagement and accepts only the four types")
    void shouldKeepEngagementType() {
        UUID person = this.person();
        UUID admin = this.organization.administrator();
        UUID guest = this.engaged(this.organization, person, "GUEST", today(), null);

        this.change(
            this.organization,
            admin,
            person,
            ENGAGEMENTS,
            guest,
            Map.of("type", "EMPLOYEE", "startDate", today().toString(), "version", 0)
        );
        for (String type : List.of("MEMBERSHIP", "VOLUNTEER")) {
            assertThat(this.engage(this.organization, person, type, today().plusDays(1), null).status()).isIn(400, 422);
        }

        assertThat(this.page(this.organization, person).path("engagements").valueStream())
            .extracting(item -> item.path("engagementType").asString())
            .containsExactly("GUEST");
    }

    @Test
    @Tag("requirement:USER-BR-0007")
    @Tag("requirement:USER-AC-0017")
    @Tag("testcase:PEOPLE-TC-0110:jsuMdkQx")
    @DisplayName("gives somebody who comes back a new record")
    void shouldAddANewRecordOnReturn() {
        UUID person = this.person();
        UUID ended = this.joined(this.organization, person, today().minusDays(30), today().minusDays(10));

        UUID current = this.joined(this.organization, person, today(), null);

        assertThat(current).isNotEqualTo(ended);
        JsonNode memberships = this.page(this.organization, person).path("memberships");
        assertThat(memberships.valueStream())
            .extracting(item -> item.path("id").asString() + " " + item.path("startDate").asString())
            .containsExactly(current + " " + today(), ended + " " + today().minusDays(30));
        assertThat(memberships.get(1).path("endDate").asString()).isEqualTo(today().minusDays(10).toString());
    }

    @Test
    @Tag("requirement:USER-BR-0006")
    @Tag("requirement:USER-AC-0017")
    @Tag("testcase:PEOPLE-TC-0111:jR1tlRgF")
    @DisplayName("keeps the access and engagements of somebody whose membership ends")
    void shouldKeepAccessWhenMembershipEnds() {
        UUID person = this.person();
        UUID read = this.create(
            this.organization.administrator(),
            this.organization,
            "statements",
            request("roles_read", "allow", "GET", "/api/v0/roles")
        );
        UUID reader = this.role(this.organization, unique("reader"), read);
        UUID group = this.group(this.organization, unique("team"), reader);
        assertThat(
            this.call(
                this.operator,
                "PATCH",
                this.organization.at("grants/users/" + person),
                Map.of("groupIds", List.of(group))
            ).status()
        ).isEqualTo(200);
        UUID membership = this.joined(this.organization, person, today().minusDays(9), null);
        this.engaged(this.organization, person, "EMPLOYEE", today().minusDays(9), null);
        List<@Nullable String> access = this.stored();
        int before = this.get(person, this.organization.at("roles")).status();

        stored(
            this.change(
                this.organization,
                this.organization.administrator(),
                person,
                MEMBERSHIPS,
                membership,
                days(today().minusDays(9), today().minusDays(1), 0)
            )
        );

        assertThat(this.stored()).isEqualTo(access);
        assertThat(this.get(person, this.organization.at("roles")).status()).isEqualTo(before);
        JsonNode listed = this.listed(this.organization, this.organization.administrator(), person);
        assertThat(listed.path("membership").asString()).isEqualTo("ENDED");
        assertThat(listed.path("engagements").size()).isEqualTo(1);
        assertThat(listed.path("groups").size()).isEqualTo(1);
    }

    @Test
    @Tag("requirement:USER-FR-0010")
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @Tag("testcase:PEOPLE-TC-0112:-80qjO6f")
    @DisplayName("lets a manager record their own days but not change their own access")
    void shouldRecordOwnDays() {
        UUID admin = this.organization.administrator();

        UUID membership = this.joined(this.organization, admin, today(), null);
        this.engaged(this.organization, admin, "EMPLOYEE", today(), null);
        stored(this.change(this.organization, admin, admin, MEMBERSHIPS, membership, days(today(), today(), 0)));

        List<@Nullable String> access = this.stored();
        assertThat(this.grant(admin, this.organization, admin).status()).isIn(403, 404);
        assertThat(this.stored()).isEqualTo(access);
    }

    @Test
    @Tag("requirement:USER-BR-0007")
    @Tag("requirement:USER-FR-0010")
    @Tag("testcase:PEOPLE-TC-0152:-3bdgbXH")
    @DisplayName("keeps a started record started and an Ended one ended")
    void shouldNotRewriteWhatHappened() {
        UUID person = this.person();
        UUID admin = this.organization.administrator();
        UUID current = this.joined(this.organization, person, today(), null);
        UUID ended = this.engaged(this.organization, person, "GUEST", today().minusDays(9), today().minusDays(5));
        List<@Nullable String> records = this.storedRecords();

        Map<String, Object> later = days(today().plusDays(1), null, 0);
        assertThat(this.change(this.organization, admin, person, MEMBERSHIPS, current, later).status()).isEqualTo(409);
        for (LocalDate end : Arrays.asList(null, today(), today().plusDays(1))) {
            Map<String, Object> reopened = days(today().minusDays(9), end, 0);
            assertThat(this.change(this.organization, admin, person, ENGAGEMENTS, ended, reopened).status())
                .as("end %s", end)
                .isEqualTo(409);
        }
        assertThat(this.storedRecords()).isEqualTo(records);

        stored(
            this.change(this.organization, admin, person, MEMBERSHIPS, current, days(today().minusDays(3), null, 0))
        );
        Map<String, Object> corrected = days(today().minusDays(20), today().minusDays(1), 0);
        stored(this.change(this.organization, admin, person, ENGAGEMENTS, ended, corrected));
    }

    @Test
    @Tag("requirement:USER-FR-0010")
    @Tag("testcase:PEOPLE-TC-0153:rfEMq1wT")
    @DisplayName("refuses a change of a record that was changed since it was read")
    void shouldRefuseStaleChange() {
        UUID person = this.person();
        UUID admin = this.organization.administrator();
        LocalDate day = today().plusDays(9);
        UUID record = this.joined(this.organization, person, day, null);
        stored(this.change(this.organization, admin, person, MEMBERSHIPS, record, days(day, day.plusDays(5), 0)));
        List<@Nullable String> records = this.storedRecords();

        Answer stale = this.change(this.organization, this.operator, person, MEMBERSHIPS, record, days(day, day, 0));

        assertThat(stale.status()).isEqualTo(409);
        assertThat(this.storedRecords()).isEqualTo(records);
    }

    @ParameterizedTest
    @CsvSource({ "SUSPENDED", "DISABLED", "RETAINED", "TOMBSTONE", "SYSTEM" })
    @Tag("requirement:USER-FR-0010")
    @Tag("testcase:PEOPLE-TC-0113:kGQzWzxZ")
    @DisplayName("answers a person who cannot have records as one that does not exist")
    void shouldTreatUnavailablePeopleAsUnknown(String state) {
        UUID person;
        if (state.equals("SYSTEM")) {
            person = Objects.requireNonNull(
                this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
            );
        } else {
            person = this.person();
            this.makeUnavailable(person, state);
        }
        List<@Nullable String> records = this.storedRecords();

        for (UUID manager : List.of(this.organization.administrator(), this.operator)) {
            Answer expected = this.add(this.organization, manager, UUID.randomUUID(), MEMBERSHIPS, days(today(), null));
            Answer answer = this.add(this.organization, manager, person, MEMBERSHIPS, days(today(), null));
            assertThat(answer.status()).isEqualTo(expected.status()).isEqualTo(404);
            assertThat(answer.json().path("error")).isEqualTo(expected.json().path("error"));
        }
        assertThat(this.storedRecords()).isEqualTo(records);
    }
}
