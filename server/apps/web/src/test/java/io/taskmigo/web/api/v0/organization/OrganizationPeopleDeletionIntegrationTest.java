package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.identity.user.application.api.UserRetentionService;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationContext;

/// Deletes people who have memberships and engagements.
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
class OrganizationPeopleDeletionIntegrationTest extends OrganizationPeopleTestSupport {

    private final UserRetentionService retention;

    OrganizationPeopleDeletionIntegrationTest(ApplicationContext context) {
        super(context);
        this.retention = context.getBean(UserRetentionService.class);
    }

    @AfterEach
    void restoreRetention() {
        this.resetRetention();
    }

    private Answer delete(UUID person) {
        return this.call(this.operator, "DELETE", "/api/v0/users/" + person, null);
    }

    private List<String> daysOf(UUID person) {
        return this.jdbc.query(
            """
            select organization_id, affiliation_type, start_date, end_date from organization_affiliations
            where user_id = ? order by organization_id, affiliation_type, start_date
            """,
            (row, number) ->
                String.join(
                    " ",
                    row.getString("organization_id"),
                    row.getString("affiliation_type"),
                    row.getString("start_date"),
                    String.valueOf(row.getString("end_date"))
                ),
            person
        );
    }

    @ParameterizedTest
    @ValueSource(ints = { 30, 0 })
    @Tag("requirement:USER-AC-0019")
    @Tag("requirement:USER-BR-0007")
    @Tag("testcase:PEOPLE-TC-0123:-0Lfws7M")
    @DisplayName("ends Current records, removes Upcoming ones and keeps Ended ones in every Organization")
    void shouldEndRecordsWhenDeleted(int days) {
        this.retainFor(days);
        UUID person = this.person();
        Place closed = this.organization("closed");
        List<Place> places = List.of(this.organization, this.otherOrganization, closed);
        for (Place place : places) {
            this.joined(place, person, today().minusDays(30), today().minusDays(20));
            this.engaged(place, person, "EMPLOYEE", today().minusDays(5), null);
            this.engaged(place, person, "CONTRACTOR", today().minusDays(5), today().plusDays(30));
            this.engaged(place, person, "GUEST", today().plusDays(5), null);
        }
        String archive = "/api/v0/organizations/" + closed.id() + "/archive";
        assertThat(this.call(this.operator, "POST", archive, null).status()).isEqualTo(200);

        assertThat(this.delete(person).status()).isEqualTo(200);

        List<String> expected = places
            .stream()
            .flatMap(place ->
                List.of(
                    place.id() + " CONTRACTOR " + today().minusDays(5) + " " + today(),
                    place.id() + " EMPLOYEE " + today().minusDays(5) + " " + today(),
                    place.id() + " MEMBERSHIP " + today().minusDays(30) + " " + today().minusDays(20)
                ).stream()
            )
            .toList();
        assertThat(this.daysOf(person)).containsExactlyInAnyOrderElementsOf(expected);
    }

    @Test
    @Tag("requirement:USER-BR-0007")
    @Tag("requirement:USER-RETENTION-FR-0002")
    @Tag("testcase:PEOPLE-TC-0124:yuOgu5QD")
    @DisplayName("keeps records and access when the deletion fails")
    void shouldKeepRecordsWhenDeletionFails() throws Exception {
        UUID person = this.person();
        UUID role = this.role(this.organization, unique("reader"));
        assertThat(this.grant(this.operator, this.organization, person, role).status()).isEqualTo(200);
        this.joined(this.organization, person, today().minusDays(5), null);
        this.engaged(this.organization, person, "GUEST", today().plusDays(5), null);
        List<@Nullable String> records = this.storedRecords();
        List<@Nullable String> access = this.stored();

        try (AutoCloseable broken = this.failingHistory()) {
            assertThat(this.delete(person).status()).isEqualTo(500);
        }

        assertThat(this.storedRecords()).isEqualTo(records);
        assertThat(this.stored()).isEqualTo(access);
    }

    @Test
    @Tag("requirement:USER-BR-0007")
    @Tag("requirement:USER-FR-0010")
    @Tag("testcase:PEOPLE-TC-0125:593uF0TF")
    @DisplayName("leaves no record lasting after a deletion that happens during a change")
    void shouldNotOutliveADeletion() {
        for (int attempt = 0; attempt < 8; attempt++) {
            UUID person = this.person();
            UUID admin = this.organization.administrator();
            UUID record = this.engaged(this.organization, person, "GUEST", today(), today().plusDays(3));

            List<Answer> answers = atOnce(
                List.of(
                    () -> this.delete(person),
                    () -> this.join(this.organization, person, today(), null),
                    () -> this.change(this.organization, admin, person, ENGAGEMENTS, record, days(today(), null, 0))
                )
            );

            assertThat(answers.getFirst().status()).isEqualTo(200);
            assertThat(this.daysOf(person)).allSatisfy(line -> assertThat(line).endsWith(" " + today()));
        }
    }

    @Test
    @Tag("requirement:USER-BR-0007")
    @Tag("requirement:USER-RETENTION-FR-0010")
    @Tag("requirement:AUDIT-FR-0007")
    @Tag("testcase:PEOPLE-TC-0126:VHRBEPCJ")
    @DisplayName("keeps Ended records without any name when a retained person is erased")
    void shouldKeepRecordsWhenErased() {
        this.retainFor(30);
        UUID person = this.person();
        String username = this.username(person);
        this.joined(this.organization, person, today().minusDays(30), today().minusDays(20));
        this.engaged(this.organization, person, "PARTNER", today().minusDays(5), null);
        assertThat(this.delete(person).status()).isEqualTo(200);
        List<String> kept = this.daysOf(person);

        AuditContexts.run(
            AuditContext.system("test", AuditExecutor.worker("worker"), AuditCause.scheduled("retention-purge-job")),
            () -> this.retention.purgeExpiredUsers(Instant.now().plus(Duration.ofDays(31)))
        );

        assertThat(this.jdbc.queryForObject("select status from users where id = ?", String.class, person)).isEqualTo(
            "TOMBSTONE"
        );
        assertThat(this.daysOf(person)).isEqualTo(kept).hasSize(2);
        assertThat(this.history(person))
            .isNotEmpty()
            .allSatisfy(entry -> assertThat(entry).doesNotContain(username, "Some", "Person"));
    }
}
