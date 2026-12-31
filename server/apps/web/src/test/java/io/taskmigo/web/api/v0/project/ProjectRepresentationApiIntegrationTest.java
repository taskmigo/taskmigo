package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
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
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationContext;
import tools.jackson.databind.JsonNode;

/// Records on whose behalf a member works in a Project, apart from membership, engagement and access.
@Tag("feature/access")
@Tag("feature/organizations")
@Tag("feature/people")
@Tag("requirement:USER-BR-0008")
@Tag("requirement:USER-FR-0013")
class ProjectRepresentationApiIntegrationTest extends ProjectRepresentationApiTestSupport {

    ProjectRepresentationApiIntegrationTest(ApplicationContext context) {
        super(context);
    }

    @Test
    @Tag("requirement:USER-AC-0020")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @Tag("testcase:PEOPLE-TC-0168:MwI0ivue")
    @DisplayName("gives and takes no access, membership, engagement, Group, Role or Statement")
    void shouldLeaveAccessAsItWas() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(TODAY, null);
        List<String> paths = List.of(
            this.shared.at("project-members"),
            this.shared.at("tickets"),
            this.otherOrganization.at("organization-people"),
            this.otherOrganization.at("tickets")
        );
        List<Integer> before = paths
            .stream()
            .map(path -> this.get(person, path).status())
            .toList();
        List<@Nullable String> rules = this.stored();
        List<@Nullable String> records = this.memberships();

        Answer added = ok(this.represent(person, this.otherOrganization.id(), TODAY, null));
        List<Integer> whileRepresented = paths
            .stream()
            .map(path -> this.get(person, path).status())
            .toList();
        ok(this.changeRepresentation(person, added.id(), TODAY, day(10)));
        ok(this.changeRepresentation(person, added.id(), TODAY, TODAY));
        Answer upcoming = ok(this.represent(person, this.otherOrganization.id(), day(5), null));
        ok(this.removeRepresentation(person, upcoming.id()));

        assertThat(before).containsOnly(403);
        assertThat(whileRepresented).isEqualTo(before);
        assertThat(this.stored()).isEqualTo(rules);
        assertThat(this.memberships()).isEqualTo(records);
    }

    @Test
    @Tag("requirement:USER-AC-0020")
    @Tag("requirement:USER-FR-0011")
    @Tag("testcase:PEOPLE-TC-0169:SdtwqpBz")
    @DisplayName("records a contractor who represents two Organizations without a membership in either")
    void shouldRepresentWithoutBelonging() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.person();
        ok(
            this.call(
                this.organization.administrator(),
                "POST",
                this.organization.at("organization-people/" + person + "/engagements"),
                Map.of("type", "CONTRACTOR", "startDate", TODAY.toString())
            )
        );
        ok(this.addMembership(person, TODAY, null));

        Answer first = ok(this.represent(person, this.organization.id(), TODAY, null));
        Answer second = ok(this.represent(person, this.otherOrganization.id(), TODAY, null));

        assertThat(first.data().path("state").asString()).isEqualTo("CURRENT");
        assertThat(second.data().path("state").asString()).isEqualTo("CURRENT");
        assertThat(
            this.jdbc.queryForObject(
                """
                select count(*) from organization_affiliations
                where user_id = ? and project_id is null and affiliation_type = 'MEMBERSHIP'
                """,
                Integer.class,
                person
            )
        ).isZero();
        assertThat(
            this.get(this.operator, this.otherOrganization.at("organization-people") + "&pageSize=100")
                .data()
                .valueStream()
                .map(item -> item.path("userId").asString())
        ).doesNotContain(person.toString());
        assertThat(represented(this.listedMember(person))).containsExactly("first", "second");
    }

    @Test
    @Tag("requirement:USER-AC-0020")
    @Tag("testcase:PEOPLE-TC-0170:GWKkMJyz")
    @DisplayName("represents nothing that nobody recorded")
    void shouldInferNothing() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(day(-10), null);
        ok(
            this.call(
                this.organization.administrator(),
                "POST",
                this.organization.at("organization-people/" + person + "/memberships"),
                Map.of("startDate", TODAY.toString())
            )
        );
        ok(
            this.call(
                this.organization.administrator(),
                "POST",
                this.organization.at("organization-people/" + person + "/engagements"),
                Map.of("type", "EMPLOYEE", "startDate", TODAY.toString())
            )
        );
        UUID role = this.role(this.shared, "nothing");
        ok(this.grant(this.shared.administrator(), this.shared, person, role));
        this.join(this.organization("third"), "CONTRIBUTOR");
        UUID membership = UUID.fromString(
            this.readMember(person).data().path("memberships").get(0).path("id").asString()
        );
        ok(this.changeMembership(this.shared.administrator(), person, membership, day(-10), day(-1)));
        ok(this.addMembership(person, TODAY, null));

        assertThat(this.representations(person)).isEmpty();
        assertThat(represented(this.listedMember(person))).isEmpty();
    }

    @Test
    @Tag("requirement:USER-AC-0020")
    @Tag("testcase:PEOPLE-TC-0171:swX27oJ7")
    @DisplayName("shows only the recorded Organization for an Employee of another one")
    void shouldShowOnlyWhatWasRecorded() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(TODAY, null);
        ok(
            this.call(
                this.organization.administrator(),
                "POST",
                this.organization.at("organization-people/" + person + "/engagements"),
                Map.of("type", "EMPLOYEE", "startDate", TODAY.toString())
            )
        );

        ok(this.represent(person, this.otherOrganization.id(), TODAY, null));

        assertThat(represented(this.listedMember(person))).containsExactly("second");
    }

    static Stream<Arguments> periods() {
        LocalDate split = TODAY;
        return Stream.of(
            Arguments.of(day(-100), split.minusDays(1), 200),
            Arguments.of(split, null, 200),
            Arguments.of(day(-101), split.minusDays(1), 409),
            Arguments.of(split.minusDays(1), split, 409),
            Arguments.of(day(-100), null, 409)
        );
    }

    @ParameterizedTest
    @MethodSource("periods")
    @Tag("testcase:PEOPLE-TC-0172:6dorp9oN")
    @DisplayName("accepts only days that lie in one membership")
    void shouldStayInOneMembership(LocalDate start, @Nullable LocalDate end, int expected) {
        UUID person = this.projectMember(day(-100), day(-1));
        ok(this.addMembership(person, TODAY, null));
        List<@Nullable String> before = this.everything();

        Answer added = this.represent(person, this.organization.id(), start, end);

        status(added, expected);
        if (expected != 200) {
            assertThat(this.everything()).isEqualTo(before);
        }
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0173:eaKDhfGD")
    @DisplayName("creates no membership for a representation of somebody who is not a member")
    void shouldNeedAMembership() {
        UUID person = this.person();
        ok(
            this.call(
                this.organization.administrator(),
                "POST",
                this.organization.at("organization-people/" + person + "/memberships"),
                Map.of("startDate", TODAY.toString())
            )
        );
        ok(
            this.call(
                this.sibling.administrator(),
                "POST",
                this.sibling.at("project-members/" + person + "/memberships"),
                Map.of("startDate", TODAY.toString())
            )
        );
        List<@Nullable String> before = this.everything();

        status(this.represent(person, this.organization.id(), TODAY, null), 409);

        assertThat(this.everything()).isEqualTo(before);
    }

    @ParameterizedTest
    @CsvSource({ "second,-60,-1,409", "second,-90,,409", "second,-30,,200", "first,-59,-30,200" })
    @Tag("requirement:USER-BR-0007")
    @Tag("testcase:PEOPLE-TC-0174:YL6DSR1e")
    @DisplayName("shares no day between two representations of one Organization")
    void shouldNotOverlap(String key, int start, @Nullable Integer end, int expected) {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(day(-90), null);
        ok(this.represent(person, this.otherOrganization.id(), day(-60), day(-31)));
        UUID organizationId = key.equals("first") ? this.organization.id() : this.otherOrganization.id();

        status(this.represent(person, organizationId, day(start), end == null ? null : day(end)), expected);
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0175:s0xd2uTk")
    @DisplayName("refuses new dates that leave the membership or meet another representation")
    void shouldKeepRulesOnChange() {
        UUID person = this.projectMember(day(-90), day(90));
        Answer early = ok(this.represent(person, this.organization.id(), day(-60), day(-31)));
        ok(this.represent(person, this.organization.id(), day(10), day(20)));
        List<@Nullable String> before = this.everything();

        status(this.changeRepresentation(person, early.id(), day(-91), day(-31)), 409);
        status(this.changeRepresentation(person, early.id(), day(-60), day(91)), 409);
        status(this.changeRepresentation(person, early.id(), day(-60), day(10)), 409);

        assertThat(this.everything()).isEqualTo(before);
    }

    @ParameterizedTest
    @CsvSource({ "owns,200", "contributes,200", "archived,409", "invited,409", "left,409", "parent,409", "never,409" })
    @Tag("testcase:PEOPLE-TC-0176:0RlOjnuK")
    @DisplayName("represents only an Organization that takes part and is not archived")
    void shouldNeedParticipation(String state, int expected) {
        UUID person = this.projectMember(TODAY, null);
        Place other = state.equals("owns") || state.equals("parent") ? this.organization : this.otherOrganization;
        UUID organizationId = other.id();
        switch (state) {
            case "contributes" -> this.join(other, "CONTRIBUTOR");
            case "archived" -> {
                this.join(other, "CONTRIBUTOR");
                this.archiveOrganization(other);
            }
            case "invited" -> this.invitation(other, "CONTRIBUTOR");
            case "left" -> {
                this.join(other, "CONTRIBUTOR");
                ok(this.end(other.administrator(), other, other.id()));
            }
            case "parent" -> {
                organizationId = this.storeOrganization("parent");
                this.jdbc.update(
                    "update organizations set parent_id = ? where id = ?",
                    organizationId,
                    this.organization.id()
                );
            }
            default -> {
            }
        }
        List<@Nullable String> before = this.everything();

        status(this.represent(person, organizationId, TODAY, null), expected);

        if (expected != 200) {
            assertThat(this.everything()).isEqualTo(before);
        }
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:PEOPLE-TC-0177:xisrLny2")
    @DisplayName("does not tell whether an Organization that never took part exists")
    void shouldNotTellWhetherAnOrganizationExists() {
        UUID person = this.projectMember(TODAY, null);

        Answer existing = this.represent(person, this.otherOrganization.id(), TODAY, null);
        Answer unknown = this.represent(person, UUID.randomUUID(), TODAY, null);

        status(unknown, existing.status());
        assertThat(unknown.json().path("error")).isEqualTo(existing.json().path("error"));
    }

    @ParameterizedTest
    @CsvSource({
        "left,-90,-5,200",
        "left,-89,0,200",
        "left,-90,1,409",
        "left,-91,-5,409",
        "archived,-90,5,200",
        "archived,-90,16,409",
        "archived,-90,,409",
    })
    @Tag("testcase:PEOPLE-TC-0178:AWz1hboX")
    @DisplayName("lets a representation of an Organization that left or is archived lose days and gain none")
    void shouldOnlyLoseDays(String state, int start, @Nullable Integer end, int expected) {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(day(-200), null);
        Answer added = ok(this.represent(person, this.otherOrganization.id(), day(-90), day(15)));
        if (state.equals("left")) {
            ok(this.end(this.otherOrganization.administrator(), this.otherOrganization, this.otherOrganization.id()));
        } else {
            this.archiveOrganization(this.otherOrganization);
        }

        status(this.changeRepresentation(person, added.id(), day(start), end == null ? null : day(end)), expected);
    }

    @Test
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:PEOPLE-TC-0179:pfPc0ltx")
    @DisplayName("keeps the representations of an Organization that is archived and allows new ones after restoring")
    void shouldKeepRepresentationsOfArchivedOrganization() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(TODAY, null);
        ok(this.represent(person, this.otherOrganization.id(), TODAY, null));
        List<String> before = this.representations(person);

        this.archiveOrganization(this.otherOrganization);
        List<String> whileArchived = this.representations(person);
        this.restoreOrganization(this.otherOrganization);
        UUID later = this.projectMember(TODAY, null);

        assertThat(whileArchived).isEqualTo(before);
        status(this.represent(later, this.otherOrganization.id(), TODAY, null), 200);
    }

    @Test
    @Tag("requirement:USER-BR-0007")
    @Tag("testcase:PEOPLE-TC-0180:x16WWhyr")
    @DisplayName("removes only an Upcoming representation and keeps history as it happened")
    void shouldPreserveHistory() {
        UUID person = this.projectMember(day(-90), null);
        Answer started = ok(this.represent(person, this.organization.id(), TODAY, null));
        status(this.removeRepresentation(person, started.id()), 409);
        status(this.changeRepresentation(person, started.id(), day(1), null), 409);
        ok(this.changeRepresentation(person, started.id(), day(-10), day(-1)));
        status(this.changeRepresentation(person, started.id(), day(-10), null), 409);

        Answer upcoming = ok(this.represent(person, this.organization.id(), day(5), null));
        status(this.removeRepresentation(person, upcoming.id()), 200);

        assertThat(this.representations(person)).containsExactly(stored("first", day(-10), day(-1)));
    }

    @Test
    @Tag("testcase:PEOPLE-TC-0181:Ns07RKJw")
    @DisplayName("never changes the Organization of a representation")
    void shouldKeepTheOrganization() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(TODAY, null);
        Answer added = ok(this.represent(person, this.organization.id(), TODAY, null));
        Map<String, Object> body = Map.of(
            "startDate",
            TODAY.toString(),
            "endDate",
            day(3).toString(),
            "version",
            0,
            "organizationId",
            this.otherOrganization.id()
        );

        this.call(
            this.shared.administrator(),
            "PATCH",
            this.shared.at("project-members/" + person + "/representations/" + added.id()),
            body
        );

        assertThat(this.representations(person)).allMatch(line -> line.startsWith("first "));
    }

    @ParameterizedTest
    @ValueSource(strings = { "change", "membership", "participation" })
    @Tag("testcase:PEOPLE-TC-0182:lfIOtTRh")
    @DisplayName("refuses a change of a representation that was changed since it was read")
    void shouldRefuseStaleChange(String cause) {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(day(-10), null);
        Answer added = ok(this.represent(person, this.otherOrganization.id(), day(-10), null));
        UUID membership = UUID.fromString(
            this.readMember(person).data().path("memberships").get(0).path("id").asString()
        );
        switch (cause) {
            case "change" -> ok(this.changeRepresentation(person, added.id(), day(-10), day(20)));
            case "membership" -> ok(
                this.changeMembership(this.shared.administrator(), person, membership, day(-10), day(20))
            );
            default -> ok(
                this.end(this.otherOrganization.administrator(), this.otherOrganization, this.otherOrganization.id())
            );
        }
        List<String> newer = this.representations(person);

        status(this.changeRepresentation(person, added.id(), day(-10), day(-1), 0), 409);

        assertThat(this.representations(person)).isEqualTo(newer);
    }

    @ParameterizedTest
    @ValueSource(strings = { "project", "owners" })
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:PEOPLE-TC-0183:tcYXnxMo")
    @DisplayName("shows and changes nothing while the Project is read-only")
    void shouldBeReadOnly(String cause) {
        UUID person = this.projectMember(day(-10), null);
        Answer current = ok(this.represent(person, this.organization.id(), day(-10), null));
        UUID later = this.projectMember(day(-10), null);
        Answer upcoming = ok(this.represent(later, this.organization.id(), day(5), null));
        if (cause.equals("project")) {
            this.jdbc.update("update projects set archived_at = now() where id = ?", this.shared.id());
        } else {
            this.archiveOrganization(this.organization);
        }
        List<@Nullable String> before = this.everything();

        List<Integer> answers = List.of(
            this.represent(this.operator, this.shared, later, this.organization.id(), day(-10), day(-9)).status(),
            this.changeAsOperator(person, current.id(), day(-10), day(10)).status(),
            this.changeAsOperator(person, current.id(), day(-10), TODAY).status(),
            this.call(
                this.operator,
                "DELETE",
                this.shared.at("project-members/" + later + "/representations/" + upcoming.id()),
                null
            ).status()
        );

        assertThat(answers).allMatch(status -> status == 403 || status == 409);
        assertThat(this.everything()).isEqualTo(before);
        assertThat(
            this.get(this.operator, this.shared.at("project-members/" + person))
                .data()
                .path("representations")
                .size()
        ).isEqualTo(1);
    }

    @ParameterizedTest
    @ValueSource(strings = { "SUSPENDED", "DISABLED", "RETAINED", "TOMBSTONE", "SYSTEM" })
    @Tag("testcase:PEOPLE-TC-0184:pvHCC7VJ")
    @DisplayName("answers for an ineligible person as for one that does not exist")
    void shouldHideIneligiblePeople(String state) {
        UUID person = this.projectMember(TODAY, null);
        if (state.equals("SYSTEM")) {
            person = Objects.requireNonNull(
                this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
            );
        } else {
            this.makeUnavailable(person, state);
        }
        List<@Nullable String> before = this.everything();

        Answer answer = this.represent(person, this.organization.id(), TODAY, null);
        Answer unknown = this.represent(UUID.randomUUID(), this.organization.id(), TODAY, null);

        status(answer, 404);
        assertThat(answer.json().path("error")).isEqualTo(unknown.json().path("error"));
        assertThat(this.everything()).isEqualTo(before);
    }

    @Test
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:PEOPLE-TC-0185:WAoJbI7h")
    @DisplayName("shows the same representations under every Organization and none of another Project")
    void shouldBeTheSameUnderEveryOrganization() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(TODAY, null);
        ok(this.represent(person, this.organization.id(), TODAY, null));
        ok(
            this.call(
                this.sibling.administrator(),
                "POST",
                this.sibling.at("project-members/" + person + "/memberships"),
                Map.of("startDate", TODAY.toString())
            )
        );
        ok(this.represent(this.sibling.administrator(), this.sibling, person, this.organization.id(), TODAY, day(1)));

        Answer first = ok(this.readMember(person));
        Answer second = ok(
            this.get(this.shared.administrator(), this.under(this.otherOrganization).at("project-members/" + person))
        );

        assertThat(second.data()).isEqualTo(first.data());
        assertThat(first.data().path("representations").size()).isEqualTo(1);
        assertThat(
            first.data().path("representations").get(0).path("endDate").isMissingNode() ||
                first.data().path("representations").get(0).path("endDate").isNull()
        ).isTrue();
    }

    @Test
    @Tag("requirement:USER-UI-0008")
    @Tag("requirement:USER-BR-0008")
    @Tag("testcase:PEOPLE-TC-0209:5cCqTuL9")
    @DisplayName("lists for a member only the Organizations represented today, and reads the newest start first")
    void shouldListOnlyWhatIsRepresentedToday() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID person = this.projectMember(day(-30), null);
        ok(this.represent(person, this.organization.id(), day(-20), day(-1)));
        ok(this.represent(person, this.otherOrganization.id(), day(1), null));
        List<String> withoutCurrent = represented(this.listedMember(person));
        ok(this.represent(person, this.organization.id(), TODAY, TODAY));

        assertThat(withoutCurrent).isEmpty();
        assertThat(represented(this.listedMember(person))).containsExactly("first");
        assertThat(
            ok(this.readMember(person))
                .data()
                .path("representations")
                .valueStream()
                .map(item -> item.path("startDate").asString())
        ).containsExactly(day(1).toString(), TODAY.toString(), day(-20).toString());
    }

    private Answer changeAsOperator(UUID person, UUID record, LocalDate start, @Nullable LocalDate end) {
        Map<String, Object> body = days(start, end);
        body.put("version", this.version("project_representations", record));
        return this.call(
            this.operator,
            "PATCH",
            this.shared.at("project-members/" + person + "/representations/" + record),
            body
        );
    }

    private JsonNode listedMember(UUID person) {
        return ok(this.get(this.shared.administrator(), this.shared.at("project-members") + "&pageSize=100"))
            .data()
            .valueStream()
            .filter(item -> item.path("userId").asString().equals(person.toString()))
            .findFirst()
            .orElseThrow();
    }

    private static List<String> represented(JsonNode member) {
        return member
            .path("represents")
            .valueStream()
            .map(item -> item.path("key").asString())
            .toList();
    }
}
