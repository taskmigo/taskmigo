package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;

import com.zaxxer.hikari.HikariDataSource;
import java.sql.Connection;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationContext;

/// Changes that are made at the same moment to who takes part in a Project.
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/tickets")
class ProjectSharingConcurrencyIntegrationTest extends ProjectSharingApiTestSupport {

    private final HikariDataSource pool;

    ProjectSharingConcurrencyIntegrationTest(ApplicationContext context) {
        super(context);
        this.pool = context.getBean(HikariDataSource.class);
    }

    @ParameterizedTest
    @CsvSource({ "leave,leave", "leave,contributor", "contributor,contributor" })
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("requirement:WORKSPACE-AC-0012")
    @Tag("testcase:WORKSPACE-TC-0322:IMeK-lXK")
    @DisplayName("keeps one owner when both owners give up at once")
    void shouldKeepOneOwnerUnderConcurrency(String first, String second) {
        UUID one = this.organization.administrator();
        UUID two = this.otherOrganization.administrator();
        for (int round = 0; round < 5; round++) {
            this.shared = this.project(this.organization, "race-" + round);
            this.join(this.otherOrganization, "OWNER");

            var former = CompletableFuture.supplyAsync(() -> this.giveUp(one, this.organization, first));
            var latter = CompletableFuture.supplyAsync(() -> this.giveUp(two, this.otherOrganization, second));

            assertThat(List.of(former.join().status(), latter.join().status())).containsExactlyInAnyOrder(200, 409);
            assertThat(this.roles()).containsValue("OWNER");
            // Only the owner that is left reads the history.
            Place left = "OWNER".equals(this.roles().get("first")) ? this.organization : this.otherOrganization;
            assertThat(Pattern.compile("LEFT|ROLE_CHANGED").matcher(this.history(left)).results().count()).isEqualTo(1);
        }
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @DisplayName("counts one of two answers to one invitation")
    void shouldAnswerOnce() {
        for (int round = 0; round < 5; round++) {
            this.shared = this.project(this.organization, "answer-" + round);
            UUID invitation = this.invitation(this.otherOrganization, "OWNER");

            var accepted = CompletableFuture.supplyAsync(() ->
                this.answer(this.otherOrganization, invitation, "accept")
            );
            var declined = CompletableFuture.supplyAsync(() ->
                this.answer(this.otherOrganization, invitation, "decline")
            );

            List<Integer> statuses = List.of(accepted.join().status(), declined.join().status());
            assertThat(statuses).containsExactlyInAnyOrder(200, 404);
            assertThat(this.roles().containsKey("second")).isEqualTo(accepted.join().status() == 200);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = { "creates a Project", "accepts another invitation" })
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("requirement:WORKSPACE-AC-0011")
    @Tag("testcase:WORKSPACE-TC-0319:CCm1xnv8")
    @DisplayName("never gives an Organization one key twice, also under concurrency")
    void shouldKeepKeysApartUnderConcurrency(String change) {
        Place west = this.organization("west");
        for (int round = 0; round < 5; round++) {
            String key = "key-" + round;
            this.shared = this.project(this.organization, key);
            UUID invitation = this.invitation(this.otherOrganization, "OWNER");
            var rival = change.equals("creates a Project")
                ? Optional.<UUID>empty()
                : Optional.of(this.invitationFrom(west, key));
            UUID person = this.person();

            var accepted = CompletableFuture.supplyAsync(() ->
                this.answer(this.otherOrganization, invitation, "accept")
            );
            var other = CompletableFuture.supplyAsync(() ->
                rival
                    .map(second -> this.answer(this.otherOrganization, second, "accept"))
                    .orElseGet(() ->
                        this.call(
                            this.otherOrganization.administrator(),
                            "POST",
                            this.otherOrganization.at("projects"),
                            Map.of("key", key, "name", "Rival", "administratorIds", List.of(person))
                        )
                    )
            );

            assertThat(List.of(accepted.join().status() < 300, other.join().status() < 300))
                .as(accepted.join().json() + " " + other.join().json())
                .containsExactlyInAnyOrder(true, false);
            Answer refused = accepted.join().status() < 300 ? other.join() : accepted.join();
            assertThat(refused.status()).isEqualTo(409);
            assertThat(refused.json().toString()).containsIgnoringCase("key");
            assertThat(
                this.jdbc.queryForObject(
                    "select count(*) from project_organizations where organization_id = ? and project_key = ?",
                    Integer.class,
                    this.otherOrganization.id(),
                    key
                )
            ).isEqualTo(1);
        }
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:WORKSPACE-TC-0323:tT6DVA_8")
    @DisplayName("keeps an owner that leaves while the only other one is being archived")
    void shouldKeepOwnerWhileTheOtherIsArchived() throws Exception {
        this.join(this.otherOrganization, "OWNER");

        Answer leaving = this.whileOpen(
            () -> this.archiveInTransaction(this.otherOrganization),
            () -> this.end(this.organization.administrator(), this.organization, this.organization.id())
        );

        assertThat(leaving.status()).as(leaving.json().toString()).isEqualTo(409);
        assertThat(this.roles()).containsEntry("first", "OWNER").containsEntry("second", "OWNER");
    }

    @ParameterizedTest
    @ValueSource(strings = { "Project", "Organization" })
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:WORKSPACE-TC-0325:g9G5oSvT")
    @DisplayName("refuses an accept that arrives while its Project or Organization is being archived")
    void shouldRefuseAcceptWhileBeingArchived(String archived) throws Exception {
        UUID invitation = this.invitation(this.otherOrganization, "OWNER");

        Answer accepted = this.whileOpen(
            () -> {
                if (archived.equals("Project")) {
                    this.archiveProjectInTransaction();
                } else {
                    this.archiveInTransaction(this.otherOrganization);
                }
            },
            () -> this.answer(this.otherOrganization, invitation, "accept")
        );

        assertThat(accepted.status()).as(accepted.json().toString()).isEqualTo(409);
        assertThat(this.roles()).containsOnlyKeys("first");
        assertThat(this.count("project_invitations")).isEqualTo(1);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:WORKSPACE-TC-0344:SRtQ5kqd")
    @DisplayName("adds nobody at once who is being archived")
    void shouldNotAddOrganizationThatIsBeingArchived() throws Exception {
        Answer added = this.whileOpen(
            () -> this.archiveInTransaction(this.otherOrganization),
            () -> this.invite(this.operator, this.organization, "second", "OWNER")
        );

        assertThat(added.status()).as(added.json().toString()).isEqualTo(404);
        assertThat(this.roles()).containsOnlyKeys("first");
    }

    @Test
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:WORKSPACE-TC-0328:ahwlvH-0")
    @DisplayName("stores no work that arrives while the last active owner is being archived")
    void shouldRefuseWorkWhileLastOwnerIsBeingArchived() throws Exception {
        Work work = this.work(this.shared, "STRING", "high", "Shared work");
        this.join(this.otherOrganization, "CONTRIBUTOR");
        Place there = this.under(this.otherOrganization);
        var stored = this.storedWork();

        Answer changed = this.whileOpen(
            () -> this.archiveInTransaction(this.organization),
            () ->
                this.call(
                    there.administrator(),
                    "PATCH",
                    there.at("tickets/" + work.ticket()),
                    Map.of("title", "Too late")
                )
        );

        assertThat(changed.status()).as(changed.json().toString()).isEqualTo(409);
        assertThat(this.read(this.moved(work, there))).doesNotContain("Too late");
        // Only the archiving itself is new in the history.
        assertThat(this.storedWork()).usingRecursiveComparison().ignoringFields("events").isEqualTo(stored);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @DisplayName("invites and adds at once when one database connection is free")
    void shouldInviteWhenOneConnectionIsFree() throws Exception {
        Place west = this.organization("west");
        List<Connection> occupied = new ArrayList<>();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int taken = 1; taken < this.pool.getMaximumPoolSize(); taken++) {
                occupied.add(this.pool.getConnection());
            }
            for (var attempt : List.of(
                Map.entry(this.organization.administrator(), "second"),
                Map.entry(this.operator, this.key(west))
            )) {
                var invited = executor.submit(() ->
                    this.invite(attempt.getKey(), this.organization, attempt.getValue(), "OWNER")
                );

                // Shorter than the pool's own timeout, so a change that waits for a second connection fails here.
                assertThat(invited)
                    .succeedsWithin(Duration.ofSeconds(10))
                    .satisfies(answer -> assertThat(answer.status()).isEqualTo(200));
            }
        } finally {
            for (Connection connection : occupied) {
                connection.close();
            }
        }
    }

    /// Returns an invitation of the second Organization to a Project of another one under the same key.
    private UUID invitationFrom(Place owner, String key) {
        Place theirs = this.project(owner, key);
        Answer invited = this.call(
            owner.administrator(),
            "POST",
            owner.at("projects/" + theirs.id() + "/invitations"),
            Map.of("organizationKey", "second", "role", "OWNER")
        );
        assertThat(invited.status()).as(invited.json().toString()).isEqualTo(200);
        return this.invitationTo(this.otherOrganization, theirs);
    }
}
