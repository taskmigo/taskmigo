package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationContext;

/// Shares one Project between Organizations: invitations, who may change them and what stays the same.
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
@Tag("feature/search")
@Tag("feature/ticket-fields")
@Tag("feature/ticket-types")
@Tag("feature/tickets")
class ProjectSharingApiIntegrationTest extends ProjectSharingApiTestSupport {

    ProjectSharingApiIntegrationTest(ApplicationContext context) {
        super(context);
    }

    @Test
    @Tag("requirement:WORKSPACE-AC-0010")
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:WORKSPACE-TC-0293:gXW32LDK")
    @DisplayName("shows one and the same Project under both owners")
    void shouldShareOneProjectWithoutCopies() {
        // Arrange
        Work work = this.work(this.shared, "STRING", "high", "Shared work");
        UUID role = this.role(this.shared, "kept_role");
        UUID member = this.person();
        assertThat(this.member(this.shared, "project-members", member).status()).isEqualTo(200);
        String before = this.read(work);
        List<String> access = List.copyOf(this.listed(this.shared.administrator(), this.shared, "roles"));

        // Act
        this.join(this.otherOrganization, "OWNER");
        Place there = this.under(this.otherOrganization);
        String seen = this.read(this.moved(work, there));
        Answer renamed = this.call(
            there.administrator(),
            "PATCH",
            there.at("tickets/" + work.ticket()),
            Map.of("title", "Changed there")
        );
        UUID added = this.create(
            there.administrator(),
            there,
            "tickets",
            ticket(work.type(), "Added there", Map.of("score", "low"))
        );

        // Assert
        assertThat(seen).isEqualTo(before);
        assertThat(this.listed(there.administrator(), there, "roles"))
            .containsExactlyInAnyOrderElementsOf(access)
            .contains(role.toString());
        assertThat(this.get(there.administrator(), there.at("project-members")).data().toString()).contains(
            member.toString()
        );
        assertThat(renamed.status()).as(renamed.json().toString()).isEqualTo(200);
        assertThat(this.listed(this.shared.administrator(), this.shared, "tickets")).containsExactlyInAnyOrder(
            work.ticket().toString(),
            added.toString()
        );
        assertThat(this.read(work)).contains("Changed there");
        for (Place own : List.of(this.organization, this.otherOrganization)) {
            for (String resource : List.of("tickets", "ticket-types", "ticket-fields")) {
                assertThat(this.listed(own.administrator(), own, resource)).doesNotContain(
                    work.ticket().toString(),
                    added.toString(),
                    work.type().toString(),
                    work.field().toString()
                );
            }
            assertThat(this.listed(own.administrator(), own, "roles")).doesNotContain(role.toString());
        }
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:WORKSPACE-TC-0294:TYvZQXfH")
    @DisplayName("keeps everything when the first owner leaves")
    void shouldKeepEverythingWhenFirstOwnerLeaves() {
        // Arrange
        Work work = this.work(this.shared, "STRING", "high", "Shared work");
        UUID role = this.role(this.shared, "kept_role");
        UUID member = this.person();
        assertThat(this.member(this.shared, "project-members", member).status()).isEqualTo(200);
        assertThat(this.grant(this.shared.administrator(), this.shared, member, role).status()).isEqualTo(200);
        this.join(this.otherOrganization, "OWNER");
        Place there = this.under(this.otherOrganization);
        String before = this.read(this.moved(work, there));
        var access = this.stored();
        String members = this.get(there.administrator(), there.at("project-members")).data().toString();

        // Act
        Answer left = this.end(this.organization.administrator(), this.organization, this.organization.id());

        // Assert
        assertThat(left.status()).as(left.json().toString()).isEqualTo(200);
        assertThat(this.read(this.moved(work, there))).isEqualTo(before);
        assertThat(this.stored()).containsExactlyElementsOf(access);
        assertThat(this.get(there.administrator(), there.at("project-members")).data().toString()).isEqualTo(members);
        assertThat(this.history(this.otherOrganization)).contains("INVITED", "ACCEPTED", "LEFT");
        assertThat(this.changes(there.administrator(), there, this.moved(work, there), this.moved(work, there)))
            .values()
            .allSatisfy(answer -> assertThat(answer.status()).isLessThan(300));
        UUID another = this.person();
        assertThat(this.member(there, "project-members", another).status()).isEqualTo(200);
        assertThat(this.grant(there.administrator(), there, another, role).status()).isEqualTo(200);
        assertThat(
            this.rename(this.otherOrganization.administrator(), this.otherOrganization, "New name").status()
        ).isEqualTo(200);
        assertThat(this.get(this.shared.administrator(), this.shared.at("tickets")).status()).isEqualTo(403);
    }

    @ParameterizedTest
    @ValueSource(strings = { "invited", "declined", "left", "removed" })
    @Tag("requirement:WORKSPACE-AC-0011")
    @Tag("requirement:WORKSPACE-AC-0013")
    @Tag("testcase:WORKSPACE-TC-0299:9FO0Qak1")
    @DisplayName("refuses the Project under an Organization that takes no part like an unknown one")
    void shouldRefuseSelectionWithoutParticipation(String relation) {
        // Arrange
        Work work = this.work(this.shared, "STRING", "high", "Shared work");
        switch (relation) {
            case "invited" -> this.invite(this.otherOrganization, "OWNER");
            case "declined" -> this.answer(
                this.otherOrganization,
                this.invitation(this.otherOrganization, "OWNER"),
                "decline"
            );
            case "left" -> {
                this.join(this.otherOrganization, "CONTRIBUTOR");
                this.end(this.otherOrganization.administrator(), this.otherOrganization, this.otherOrganization.id());
            }
            default -> {
                this.join(this.otherOrganization, "CONTRIBUTOR");
                this.end(this.organization.administrator(), this.organization, this.otherOrganization.id());
            }
        }
        Place there = this.under(this.otherOrganization);
        var stored = this.storedWork();

        for (UUID person : List.of(this.shared.administrator(), this.operator)) {
            // Act
            Answer refused = this.get(person, there.at("tickets/" + work.ticket()));
            Answer unknown = this.get(
                person,
                "/api/v0/tickets/" + work.ticket() + this.otherOrganization.query() + "&projectId=" + UUID.randomUUID()
            );
            Answer changed = this.call(person, "PATCH", there.at("tickets/" + work.ticket()), Map.of("title", "No"));

            // Assert
            assertThat(refused.status()).isEqualTo(403);
            Answer unknownChange = this.call(
                person,
                "PATCH",
                "/api/v0/tickets/" + work.ticket() + this.otherOrganization.query() + "&projectId=" + UUID.randomUUID(),
                Map.of("title", "No")
            );
            assertThat(changed.status()).isEqualTo(403).isEqualTo(unknownChange.status());
            assertThat(changed.json().path("error")).isEqualTo(unknownChange.json().path("error"));
            assertThat(refused.json().path("error")).isEqualTo(unknown.json().path("error"));
        }
        assertThat(this.storedWork()).isEqualTo(stored);
        for (UUID person : List.of(this.shared.administrator(), this.operator)) {
            assertThat(this.get(person, this.shared.at("tickets/" + work.ticket())).status()).isEqualTo(200);
            assertThat(
                this.call(person, "PATCH", this.shared.at("tickets/" + work.ticket()), Map.of("title", "Own")).status()
            ).isEqualTo(200);
        }
    }

    @Test
    @Tag("requirement:WORKSPACE-AC-0013")
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:WORKSPACE-TC-0298:XtmmEsiF")
    @DisplayName("gives, changes and removes no access or membership by taking part")
    void shouldGiveNoAccessByTakingPart() {
        this.work(this.shared, "STRING", "high", "Shared work");
        var access = this.stored();
        var records = this.memberships();

        this.join(this.otherOrganization, "OWNER");

        UUID outsider = this.otherOrganization.administrator();
        Place there = this.under(this.otherOrganization);
        for (String path : List.of("tickets", "ticket-types", "ticket-fields", "project-members", "roles", "groups")) {
            assertThat(this.get(outsider, there.at(path)).status())
                .as(path)
                .isEqualTo(403);
        }
        assertThat(this.stored()).containsExactlyElementsOf(access);
        assertThat(this.memberships()).isEqualTo(records);

        this.end(outsider, this.otherOrganization, this.otherOrganization.id());

        assertThat(this.stored()).containsExactlyElementsOf(access);
        assertThat(this.memberships()).isEqualTo(records);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("requirement:WORKSPACE-AC-0011")
    @Tag("testcase:WORKSPACE-TC-0303:AtOP81tL")
    @DisplayName("changes nothing until an invitation is accepted")
    void shouldChangeNothingUntilAccepted() {
        UUID declined = this.invitation(this.otherOrganization, "OWNER");

        assertThat(this.roles()).containsOnlyKeys("first");
        assertThat(
            this.listed(this.otherOrganization.administrator(), this.otherOrganization, "projects")
        ).doesNotContain(this.shared.id().toString());
        assertThat(this.answer(this.otherOrganization, declined, "decline").status()).isEqualTo(200);
        assertThat(this.answer(this.otherOrganization, declined, "accept").status()).isEqualTo(404);

        UUID withdrawn = this.invitation(this.otherOrganization, "OWNER");
        assertThat(
            this.call(
                this.organization.administrator(),
                "DELETE",
                this.organization.at("projects/" + this.shared.id() + "/invitations/" + withdrawn),
                null
            ).status()
        ).isEqualTo(200);
        assertThat(this.answer(this.otherOrganization, withdrawn, "accept").status()).isEqualTo(404);
        assertThat(this.roles()).containsOnlyKeys("first");
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("requirement:WORKSPACE-BR-0002")
    @DisplayName("lets only the Organization that has to decide change a participation")
    void shouldRefuseChangesByOthers() {
        Place west = this.organization("west");
        Place south = this.organization("south");
        this.join(west, "CONTRIBUTOR");
        UUID invitation = this.invitation(south, "OWNER");
        Map<String, String> roles = this.roles();
        String projects = "projects/" + this.shared.id();
        UUID manager = west.administrator();

        assertThat(this.invite(manager, west, "second", "OWNER").status()).isEqualTo(409);
        assertThat(
            this.call(manager, "DELETE", west.at(projects + "/invitations/" + invitation), null).status()
        ).isEqualTo(409);
        assertThat(this.end(manager, west, this.organization.id()).status()).isEqualTo(409);
        assertThat(this.call(manager, "POST", west.at(projects + "/contributor"), null).status()).isEqualTo(409);
        assertThat(this.end(south.administrator(), south, west.id()).status()).isEqualTo(404);
        for (Place other : List.of(this.organization, this.otherOrganization, west)) {
            assertThat(this.answer(other, invitation, "accept").status()).isEqualTo(404);
            assertThat(this.answer(other, invitation, "decline").status()).isEqualTo(404);
        }
        assertThat(this.invite(this.shared.administrator(), this.organization, "second", "OWNER").status()).isEqualTo(
            403
        );
        assertThat(this.end(this.shared.administrator(), this.organization, west.id()).status()).isEqualTo(403);
        assertThat(this.roles()).isEqualTo(roles);
        assertThat(this.count("project_invitations")).isEqualTo(1);
    }

    @Test
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:WORKSPACE-TC-0306:C5xo-RMt")
    @DisplayName("lets no owner end or demote another owner")
    void shouldProtectOwnersFromEachOther() {
        this.join(this.otherOrganization, "OWNER");

        assertThat(
            this.end(this.organization.administrator(), this.organization, this.otherOrganization.id()).status()
        ).isEqualTo(409);
        assertThat(
            this.end(this.otherOrganization.administrator(), this.otherOrganization, this.organization.id()).status()
        ).isEqualTo(409);
        assertThat(
            this.invite(this.organization.administrator(), this.organization, "second", "CONTRIBUTOR").status()
        ).isEqualTo(409);
        assertThat(
            this.invite(this.otherOrganization.administrator(), this.otherOrganization, "first", "CONTRIBUTOR").status()
        ).isEqualTo(409);
        assertThat(this.roles()).containsEntry("first", "OWNER").containsEntry("second", "OWNER");
    }

    @Test
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("lets a contributor manage nothing, and an owner that joined later everything")
    void shouldKeepManagementToOwners() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        UUID contributor = this.otherOrganization.administrator();
        String address = "projects/" + this.shared.id();

        assertThat(this.rename(contributor, this.otherOrganization, "Mine").status()).isEqualTo(409);
        assertThat(
            this.call(contributor, "POST", this.otherOrganization.at(address + "/archive"), null).status()
        ).isEqualTo(409);
        assertThat(this.get(contributor, this.otherOrganization.at(address + "/history")).status()).isEqualTo(403);

        this.join(this.otherOrganization, "OWNER");

        assertThat(this.rename(contributor, this.otherOrganization, "Ours").status()).isEqualTo(200);
        assertThat(
            this.call(contributor, "POST", this.otherOrganization.at(address + "/archive"), null).status()
        ).isEqualTo(200);
        assertThat(
            this.call(contributor, "POST", this.otherOrganization.at(address + "/restore"), null).status()
        ).isEqualTo(200);
        assertThat(this.get(contributor, this.otherOrganization.at(address + "/history")).status()).isEqualTo(200);
    }

    @Test
    @Tag("requirement:WORKSPACE-BR-0002")
    @Tag("requirement:WORKSPACE-AC-0013")
    @Tag("testcase:WORKSPACE-TC-0297:7E01tpCP")
    @DisplayName("keeps the access of an Organization and of its Project apart after it joined")
    void shouldKeepAccessApartAfterJoining() {
        // Arrange
        Work work = this.work(this.shared, "STRING", "high", "Shared work");
        UUID member = this.person();
        assertThat(this.member(this.otherOrganization, "organization-people", member).status()).isEqualTo(200);

        // Act
        this.join(this.otherOrganization, "OWNER");

        // Assert
        for (UUID outsider : List.of(this.otherOrganization.administrator(), member)) {
            for (Place address : List.of(this.shared, this.under(this.otherOrganization))) {
                for (String path : List.of(
                    "tickets",
                    "tickets/" + work.ticket(),
                    "ticket-types",
                    "ticket-fields",
                    "project-members",
                    "roles",
                    "groups"
                )) {
                    assertThat(this.get(outsider, address.at(path)).status())
                        .as(path)
                        .isEqualTo(403);
                }
                assertThat(
                    this.get(outsider, at(address, "tickets", "filterBy", "object.title == \"Shared work\"")).status()
                ).isEqualTo(403);
            }
            assertThat(this.get(outsider, "/api/v0/me/projects").data().toString()).doesNotContain(
                this.shared.id().toString()
            );
        }
        for (String path : List.of("tickets", "roles", "organization-people")) {
            assertThat(this.get(this.shared.administrator(), this.otherOrganization.at(path)).status())
                .as(path)
                .isEqualTo(403);
        }
        assertThat(
            this.get(this.otherOrganization.administrator(), this.otherOrganization.at("organization-people"))
                .data()
                .toString()
        )
            .contains(member.toString())
            .doesNotContain(this.shared.administrator().toString());
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:WORKSPACE-TC-0305:o3hlA2i1")
    @DisplayName("refuses every change of somebody without the permission in the Organization that decides")
    void shouldRefuseEveryChangeWithoutPermission() {
        // Arrange
        Place west = this.organization("west");
        Place south = this.organization("south");
        Place parent = this.organization("parent");
        Place unrelated = this.organization("unrelated");
        this.organization("another");
        this.jdbc.update("update organizations set parent_id = ? where id = ?", parent.id(), south.id());
        this.join(west, "CONTRIBUTOR");
        UUID invitation = this.invitation(south, "OWNER");
        String project = "projects/" + this.shared.id();
        String accept = "project-invitations/" + invitation + "/accept";
        String decline = "project-invitations/" + invitation + "/decline";
        String withdraw = project + "/invitations/" + invitation;
        String history = this.history(this.organization);
        var invitations = this.openInvitations();
        Map<String, String> roles = this.roles();
        Map<String, Object> another = Map.of("organizationKey", "another", "role", "OWNER");
        UUID westManager = west.administrator();
        UUID projectAdministrator = this.shared.administrator();

        // Act
        Map<String, Answer> refused = new LinkedHashMap<>();
        refused.put("west invites", this.call(westManager, "POST", west.at(project + "/invitations"), another));
        refused.put("west withdraws", this.call(westManager, "DELETE", west.at(withdraw), null));
        refused.put("west ends north", this.end(westManager, west, this.organization.id()));
        refused.put(
            "west makes north a contributor",
            this.call(westManager, "POST", this.organization.at(project + "/contributor"), null)
        );
        refused.put("south ends west", this.end(south.administrator(), south, west.id()));
        refused.put("south ends west as west", this.end(south.administrator(), west, west.id()));
        for (var actor : Map.of("north", this.organization, "parent", parent, "unrelated", unrelated).entrySet()) {
            UUID manager = actor.getValue().administrator();
            refused.put(actor.getKey() + " accepts", this.call(manager, "POST", south.at(accept), null));
            refused.put(actor.getKey() + " declines", this.call(manager, "POST", south.at(decline), null));
            refused.put(
                actor.getKey() + " accepts as itself",
                this.call(manager, "POST", actor.getValue().at(accept), null)
            );
        }
        refused.put(
            "Project Administrator invites",
            this.call(projectAdministrator, "POST", this.organization.at(project + "/invitations"), another)
        );
        refused.put("Project Administrator ends west", this.end(projectAdministrator, this.organization, west.id()));

        // Assert
        refused.forEach((change, answer) -> assertThat(answer.status()).as(change).isIn(403, 404, 409));
        assertThat(this.roles()).isEqualTo(roles);
        assertThat(this.openInvitations()).isEqualTo(invitations);
        assertThat(this.history(this.organization)).isEqualTo(history);
    }

    @ParameterizedTest
    @ValueSource(strings = { "contributor", "left", "removed" })
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:WORKSPACE-TC-0308:Eh47Dw00")
    @DisplayName("takes what only an owner may do away at once")
    void shouldEndOwnerRightsAtOnce(String change) {
        // Arrange
        this.join(this.otherOrganization, "OWNER");
        String token = this.token(this.otherOrganization.administrator());
        String project = "projects/" + this.shared.id();
        assertThat(this.send(token, "GET", this.otherOrganization.at(project + "/history"), null).status()).isEqualTo(
            200
        );

        // Act
        if (change.equals("left")) {
            this.end(this.otherOrganization.administrator(), this.otherOrganization, this.otherOrganization.id());
        } else {
            this.giveUp(this.otherOrganization.administrator(), this.otherOrganization, "contributor");
            if (change.equals("removed")) {
                this.end(this.organization.administrator(), this.organization, this.otherOrganization.id());
            }
        }

        // Assert
        this.organization("west");
        List<Answer> refused = List.of(
            this.send(token, "PATCH", this.otherOrganization.at(project), Map.of("name", "Mine")),
            this.send(token, "POST", this.otherOrganization.at(project + "/archive"), null),
            this.send(
                token,
                "POST",
                this.otherOrganization.at(project + "/invitations"),
                Map.of("organizationKey", "west", "role", "OWNER")
            ),
            this.send(token, "GET", this.otherOrganization.at(project + "/history"), null)
        );
        assertThat(refused).allSatisfy(answer -> assertThat(answer.status()).isIn(403, 404, 409));
        assertThat(this.count("project_invitations")).isZero();
        assertThat(this.jdbc.queryForMap("select name, archived_at from projects where id = ?", this.shared.id()))
            .containsEntry("name", "shared")
            .containsEntry("archived_at", null);
    }

    @ParameterizedTest
    @ValueSource(strings = { "invited Organization", "every owner", "Project" })
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:WORKSPACE-TC-0314:iJ2kkGvW")
    @DisplayName("refuses to accept while something that the invitation needs is archived")
    void shouldRefuseAcceptingWhileArchived(String archived) {
        // Arrange
        UUID invitation = this.invitation(this.otherOrganization, "OWNER");
        switch (archived) {
            case "invited Organization" -> this.archiveOrganization(this.otherOrganization);
            case "every owner" -> this.archiveOrganization(this.organization);
            default -> assertThat(
                this.call(
                    this.organization.administrator(),
                    "POST",
                    this.organization.at("projects/" + this.shared.id() + "/archive"),
                    null
                ).status()
            ).isEqualTo(200);
        }
        var invitations = this.openInvitations();

        // Act
        Answer refused = this.answer(this.otherOrganization, invitation, "accept");

        // Assert
        // An archived Organization is refused before the change is looked at.
        assertThat(refused.status()).as(refused.json().toString()).isIn(403, 409);
        assertThat(this.roles()).containsOnlyKeys("first");
        assertThat(this.openInvitations()).isEqualTo(invitations);
    }

    @ParameterizedTest
    @CsvSource({ "OWNER,false", "OWNER,true", "CONTRIBUTOR,false" })
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("requirement:WORKSPACE-AC-0011")
    @Tag("testcase:WORKSPACE-TC-0317:ci1bcbc4")
    @DisplayName("refuses to accept a key that the Organization takes part in already")
    void shouldRefuseAcceptingTakenKey(String role, boolean archived) {
        // Arrange
        Work work = this.work(this.shared, "STRING", "high", "Shared work");
        UUID invitation = this.invitation(this.otherOrganization, "OWNER");
        Place home = role.equals("OWNER") ? this.otherOrganization : this.organization("west");
        Place earlier = this.project(home, "shared");
        if (role.equals("CONTRIBUTOR")) {
            Answer invited = this.call(
                home.administrator(),
                "POST",
                home.at("projects/" + earlier.id() + "/invitations"),
                Map.of("organizationKey", "second", "role", "CONTRIBUTOR")
            );
            assertThat(invited.status()).as(invited.json().toString()).isEqualTo(200);
            assertThat(
                this.answer(
                    this.otherOrganization,
                    this.invitationTo(this.otherOrganization, earlier),
                    "accept"
                ).status()
            ).isEqualTo(200);
        }
        if (archived) {
            this.jdbc.update("update projects set archived_at = now() where id = ?", earlier.id());
        }
        var participations = this.participations();
        var stored = this.storedWork();

        // Act
        Answer refused = this.answer(this.otherOrganization, invitation, "accept");

        // Assert
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.json().toString()).containsIgnoringCase("key");
        assertThat(this.listed(this.otherOrganization.administrator(), this.otherOrganization, "projects"))
            .contains(earlier.id().toString())
            .doesNotContain(this.shared.id().toString());
        assertThat(this.participations()).isEqualTo(participations);
        assertThat(this.storedWork()).isEqualTo(stored);
        assertThat(this.read(work)).contains("Shared work");
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @DisplayName("tells only an owner whether a key names an Organization")
    void shouldTellOnlyOwnersAboutKeys() {
        this.join(this.otherOrganization, "CONTRIBUTOR");
        this.organization("west");

        for (UUID project : List.of(this.shared.id(), UUID.randomUUID())) {
            Answer existing = this.call(
                this.otherOrganization.administrator(),
                "POST",
                this.otherOrganization.at("projects/" + project + "/invitations"),
                Map.of("organizationKey", "west", "role", "OWNER")
            );
            Answer unknown = this.call(
                this.otherOrganization.administrator(),
                "POST",
                this.otherOrganization.at("projects/" + project + "/invitations"),
                Map.of("organizationKey", "nobody", "role", "OWNER")
            );

            assertThat(existing.status()).isEqualTo(unknown.status()).isIn(404, 409);
            assertThat(existing.json().path("error")).isEqualTo(unknown.json().path("error"));
        }
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:WORKSPACE-TC-0309:eUUMTm8l")
    @DisplayName("answers alike for an unknown and an archived Organization")
    void shouldNotTellArchivedFromUnknown() {
        this.archiveOrganization(this.otherOrganization);

        Answer archived = this.invite(this.organization.administrator(), this.organization, "second", "OWNER");
        Answer unknown = this.invite(this.organization.administrator(), this.organization, "nobody", "OWNER");

        assertThat(archived.status()).isEqualTo(404).isEqualTo(unknown.status());
        assertThat(archived.json().path("error")).isEqualTo(unknown.json().path("error"));
        assertThat(this.count("project_invitations")).isZero();
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:WORKSPACE-TC-0311:e2R1ZcPc")
    @DisplayName("keeps one open invitation and refuses a role that is there already")
    void shouldKeepOneInvitation() {
        this.invite(this.otherOrganization, "CONTRIBUTOR");

        assertThat(
            this.invite(this.organization.administrator(), this.organization, "second", "OWNER").status()
        ).isEqualTo(409);
        assertThat(
            this.invite(this.organization.administrator(), this.organization, "first", "OWNER").status()
        ).isEqualTo(409);
        assertThat(
            this.jdbc.queryForList("select participation_role from project_invitations", String.class)
        ).containsExactly("CONTRIBUTOR");

        Place west = this.organization("west");
        this.join(west, "CONTRIBUTOR");
        assertThat(
            this.invite(this.organization.administrator(), this.organization, "west", "CONTRIBUTOR").status()
        ).isEqualTo(409);
        assertThat(this.roles()).containsEntry("west", "CONTRIBUTOR");
        assertThat(this.count("project_invitations")).isEqualTo(1);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @DisplayName("adds an Organization at once for somebody who may answer for it")
    void shouldAddAtOnceForManagerOfBoth() {
        Answer added = this.invite(this.operator, this.organization, "second", "OWNER");

        assertThat(added.status()).as(added.json().toString()).isEqualTo(200);
        assertThat(this.roles()).containsEntry("second", "OWNER");
        assertThat(this.count("project_invitations")).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = { "everything", "only reading", "a Deny on accepting" })
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @DisplayName("adds at once only for somebody who may also accept for the invited Organization")
    void shouldAddAtOnceOnlyWithBothPermissions(String held) {
        // Arrange
        UUID manager = this.organization.administrator();
        Place invited = this.otherOrganization;
        List<UUID> roles = new ArrayList<>();
        if (held.equals("only reading")) {
            UUID read = this.create(
                invited.administrator(),
                invited,
                "statements",
                request("read_invitations", "allow", "GET", "/api/v0/project-invitations")
            );
            roles.add(this.role(invited, "invitation_reader", read));
        } else {
            roles.add(
                this.get(invited.administrator(), invited.at("roles"))
                    .data()
                    .valueStream()
                    .filter(item -> item.path("code").asString().equals("organization-administrator"))
                    .map(item -> UUID.fromString(item.path("id").asString()))
                    .findFirst()
                    .orElseThrow()
            );
            if (held.equals("a Deny on accepting")) {
                UUID deny = this.create(
                    invited.administrator(),
                    invited,
                    "statements",
                    request("never_accept", "deny", "POST", "/api/v0/project-invitations/[^/]+/accept")
                );
                roles.add(this.role(invited, "never_accepting", deny));
            }
        }
        Answer granted = this.grant(invited.administrator(), invited, manager, roles.toArray(UUID[]::new));
        assertThat(granted.status()).as(granted.json().toString()).isEqualTo(200);

        // Act
        Answer answer = this.invite(manager, this.organization, "second", "OWNER");

        // Assert
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        boolean atOnce = held.equals("everything");
        assertThat(this.roles().containsKey("second")).isEqualTo(atOnce);
        assertThat(this.count("project_invitations")).isEqualTo(atOnce ? 0 : 1);
    }

    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("requirement:WORKSPACE-AC-0011")
    @DisplayName("keeps one key for one Project in every Organization")
    void shouldKeepKeysApart() {
        // The second Organization has a Project "one" of its own.
        Answer invited = this.call(
            this.organization.administrator(),
            "POST",
            this.organization.at("projects/" + this.project.id() + "/invitations"),
            Map.of("organizationKey", "second", "role", "OWNER")
        );
        UUID invitation = this.invitationTo(this.otherOrganization, this.project);

        assertThat(invited.status()).isEqualTo(200);
        assertThat(this.answer(this.otherOrganization, invitation, "accept").status()).isEqualTo(409);
        assertThat(this.count("project_invitations")).isEqualTo(1);

        this.join(this.otherOrganization, "CONTRIBUTOR");
        Answer duplicate = this.call(
            this.otherOrganization.administrator(),
            "POST",
            this.otherOrganization.at("projects"),
            Map.of("key", "shared", "name", "Again", "administratorIds", List.of(this.person()))
        );

        assertThat(duplicate.status()).isEqualTo(409);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("requirement:WORKSPACE-AC-0012")
    @Tag("testcase:WORKSPACE-TC-0320:XaOCF7LH")
    @DisplayName("keeps the only owner, also beside contributors and invitations")
    void shouldKeepTheOnlyOwner() {
        Place west = this.organization("west");
        this.join(west, "CONTRIBUTOR");
        this.invite(this.otherOrganization, "OWNER");

        assertThat(
            this.end(this.organization.administrator(), this.organization, this.organization.id()).status()
        ).isEqualTo(409);
        assertThat(
            this.call(
                this.organization.administrator(),
                "POST",
                this.organization.at("projects/" + this.shared.id() + "/contributor"),
                null
            ).status()
        ).isEqualTo(409);
        assertThat(this.roles()).containsEntry("first", "OWNER").containsEntry("west", "CONTRIBUTOR");
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:WORKSPACE-TC-0321:h0j3MyTM")
    @DisplayName("keeps the last owner that is not archived")
    void shouldKeepTheLastActiveOwner() {
        this.join(this.otherOrganization, "OWNER");
        this.archiveOrganization(this.otherOrganization);
        String contributor = "projects/" + this.shared.id() + "/contributor";

        assertThat(
            this.end(this.organization.administrator(), this.organization, this.organization.id()).status()
        ).isEqualTo(409);
        assertThat(
            this.call(this.organization.administrator(), "POST", this.organization.at(contributor), null).status()
        ).isEqualTo(409);

        this.restoreOrganization(this.otherOrganization);

        assertThat(
            this.end(this.organization.administrator(), this.organization, this.organization.id()).status()
        ).isEqualTo(200);
        assertThat(this.roles()).containsOnlyKeys("second");
    }

    @ParameterizedTest
    @ValueSource(strings = { "owner", "contributor" })
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:WORKSPACE-TC-0326:UQ_UiUYG")
    @DisplayName("stays changeable while one owner is active, also below an archived Organization")
    void shouldStayWritableWithOneActiveOwner(String archived) {
        // Arrange
        Work work = this.work(this.shared, "STRING", "high", "Shared work");
        UUID role = this.role(this.shared, "kept_role");
        this.join(this.otherOrganization, archived.toUpperCase(Locale.ROOT));
        this.archiveOrganization(this.otherOrganization);
        Place there = this.under(this.otherOrganization);
        Work seen = this.moved(work, there);

        // Act
        Map<String, Answer> changes = this.changes(this.shared.administrator(), there, seen, seen);
        UUID member = this.person();
        Answer added = this.member(there, "project-members", member);
        Answer granted = this.grant(there.administrator(), there, member, role);
        Answer named = this.call(
            there.administrator(),
            "PATCH",
            there.at("roles/" + role),
            Map.of("displayName", "Still open")
        );
        Answer elsewhere = this.call(
            this.shared.administrator(),
            "PATCH",
            this.shared.at("tickets/" + work.ticket()),
            Map.of("title", "Still open")
        );
        Answer renamed = this.rename(this.organization.administrator(), this.organization, "Still open");

        // Assert
        assertThat(changes)
            .values()
            .allSatisfy(answer -> assertThat(answer.status()).as(answer.json().toString()).isLessThan(300));
        assertThat(List.of(added, granted, named, elsewhere, renamed)).allSatisfy(answer ->
            assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200)
        );
    }

    @ParameterizedTest
    @CsvSource({ "true,contributor", "true,owner", "false,contributor", "false,owner" })
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("testcase:WORKSPACE-TC-0327:HeJQimpe")
    @DisplayName("is read-only while every owner is archived, until one is restored")
    void shouldBeReadOnlyWithoutActiveOwner(boolean defaultContributes, String then) {
        // Arrange
        Work work = this.work(this.shared, "STRING", "high", "Shared work");
        UUID role = this.role(this.shared, "kept_role");
        Place contributor = defaultContributes ? this.defaultOrganization() : this.organization("west");
        this.join(this.otherOrganization, "OWNER");
        this.join(contributor, "CONTRIBUTOR");
        this.organization("waiting");
        this.archiveOrganization(this.organization);
        this.archiveOrganization(this.otherOrganization);
        Place there = this.under(contributor);
        Work seen = this.moved(work, there);
        UUID member = this.person();
        var stored = this.storedWork();
        var access = this.stored();
        var participations = this.participations();
        String project = "projects/" + this.shared.id();

        // Act
        Map<String, Answer> changes = this.changes(this.shared.administrator(), there, seen, seen);
        List<Answer> others = List.of(
            this.member(there, "project-members", member),
            this.grant(there.administrator(), there, member, role),
            this.call(there.administrator(), "PATCH", there.at("roles/" + role), Map.of("displayName", "No")),
            this.rename(contributor.administrator(), contributor, "No"),
            this.rename(this.otherOrganization.administrator(), this.otherOrganization, "No"),
            this.invite(this.otherOrganization.administrator(), this.otherOrganization, "waiting", "OWNER"),
            this.call(
                this.otherOrganization.administrator(),
                "POST",
                this.otherOrganization.at(project + "/contributor"),
                null
            )
        );

        // Assert
        assertThat(this.read(seen)).contains(work.ticket().toString());
        for (String path : List.of("project-members", "roles")) {
            assertThat(this.get(there.administrator(), there.at(path)).status())
                .as(path)
                .isEqualTo(200);
        }
        assertThat(
            this.get(contributor.administrator(), contributor.at(project + "/organizations")).status()
        ).isEqualTo(200);
        assertThat(changes)
            .values()
            .allSatisfy(answer -> assertThat(answer.status()).isEqualTo(409));
        assertThat(others).allSatisfy(answer ->
            assertThat(answer.status()).as(answer.json().toString()).isIn(403, 404, 409)
        );
        assertThat(this.storedWork()).isEqualTo(stored);
        assertThat(this.stored()).containsExactlyElementsOf(access);
        assertThat(this.participations()).isEqualTo(participations);

        this.restoreOrganization(this.otherOrganization);

        // The same changes, then, below the contributor or below the restored owner.
        Place open = then.equals("owner") ? this.under(this.otherOrganization) : there;
        Work reopened = this.moved(work, open);
        assertThat(this.changes(this.shared.administrator(), open, reopened, reopened))
            .values()
            .allSatisfy(answer -> assertThat(answer.status()).as(answer.json().toString()).isLessThan(300));
        assertThat(
            List.of(
                this.member(open, "project-members", member),
                this.grant(open.administrator(), open, member, role),
                this.call(open.administrator(), "PATCH", open.at("roles/" + role), Map.of("displayName", "Yes")),
                this.rename(this.otherOrganization.administrator(), this.otherOrganization, "Open again"),
                this.invite(this.otherOrganization.administrator(), this.otherOrganization, "waiting", "OWNER")
            )
        ).allSatisfy(answer -> assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200));
    }

    @Test
    @Tag("requirement:WORKSPACE-UI-0012")
    @Tag("requirement:WORKSPACE-FR-0001")
    @DisplayName("answers the address of a shared Project below each of its Organizations")
    void shouldAnswerEveryAddressOfSharedProject() {
        this.join(this.otherOrganization, "OWNER");
        String address = "/api/v0/me/projects?projectKey=shared&organizationKey=";

        for (String key : List.of("first", "second")) {
            Answer found = this.get(this.shared.administrator(), address + key);

            assertThat(found.data().size()).as(found.json().toString()).isEqualTo(1);
            assertThat(found.data().get(0).path("id").asString()).isEqualTo(this.shared.id().toString());
            assertThat(found.data().get(0).path("organization").path("key").asString()).isEqualTo(key);
        }
        assertThat(
            this.get(this.shared.administrator(), address + "nobody")
                .data()
                .size()
        ).isZero();
        assertThat(
            this.get(this.otherOrganization.administrator(), address + "second")
                .data()
                .size()
        ).isZero();

        this.end(this.organization.administrator(), this.organization, this.organization.id());

        assertThat(
            this.get(this.shared.administrator(), address + "first")
                .data()
                .size()
        ).isZero();
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("requirement:WORKSPACE-BR-0005")
    @Tag("testcase:WORKSPACE-TC-0329:4q3TO6pF")
    @DisplayName("adds nobody to an archived Project and still lets Organizations leave it")
    void shouldOnlyLetLeaveAnArchivedProject() {
        Place west = this.organization("west");
        this.join(west, "CONTRIBUTOR");
        this.join(this.otherOrganization, "OWNER");
        String address = "projects/" + this.shared.id();
        this.call(this.organization.administrator(), "POST", this.organization.at(address + "/archive"), null);

        this.organization("south");
        for (UUID by : List.of(this.organization.administrator(), this.operator)) {
            assertThat(this.invite(by, this.organization, "south", "OWNER").status()).isEqualTo(409);
        }
        assertThat(this.count("project_invitations")).isZero();
        assertThat(
            this.call(
                this.organization.administrator(),
                "POST",
                this.organization.at(address + "/contributor"),
                null
            ).status()
        ).isEqualTo(409);
        assertThat(this.end(west.administrator(), west, west.id()).status()).isEqualTo(200);
        assertThat(
            this.end(this.organization.administrator(), this.organization, this.organization.id()).status()
        ).isEqualTo(200);
        assertThat(this.roles()).containsOnlyKeys("second");
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0007")
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("lists a shared Project once per Organization and names who changed its Organizations")
    void shouldListAndRecordParticipation() {
        this.join(this.otherOrganization, "CONTRIBUTOR");

        Answer listed = this.get(this.otherOrganization.administrator(), this.otherOrganization.at("projects"));
        var entry = listed
            .data()
            .valueStream()
            .filter(item -> item.path("id").asString().equals(this.shared.id().toString()))
            .toList();
        assertThat(entry).hasSize(1);
        assertThat(entry.getFirst().path("role").asString()).isEqualTo("CONTRIBUTOR");
        assertThat(
            entry
                .getFirst()
                .path("organizations")
                .valueStream()
                .map(item -> item.path("key").asString())
        ).containsExactly("first", "second");

        Answer history = this.get(
            this.organization.administrator(),
            this.organization.at("projects/" + this.shared.id() + "/history")
        );
        assertThat(history.data().toString()).contains("INVITED", "ACCEPTED");
    }
}
