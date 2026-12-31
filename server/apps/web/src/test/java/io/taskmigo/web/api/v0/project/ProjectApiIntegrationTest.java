package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.web.api.support.ProjectPages;
import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.util.ArrayList;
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
import tools.jackson.databind.JsonNode;

/// Creates, renames, archives and restores Projects, and shows them to the people who may see them.
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
class ProjectApiIntegrationTest extends AccessScopeTestSupport {

    private final AccessibleScopes accessible;

    ProjectApiIntegrationTest(ApplicationContext context) {
        super(context);
        this.accessible = context.getBean(AccessibleScopes.class);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @Tag("requirement:WORKSPACE-AC-0005")
    @Tag("testcase:WORKSPACE-TC-0033:7iGo7RMG")
    @Tag("testcase:WORKSPACE-TC-0100:nAk85ayE")
    @DisplayName("creates active Projects that only their named administrators can open")
    void shouldCreateProjectsForNamedAdministratorsOnly() {
        UUID person = this.person();
        UUID creator = this.organization.administrator();

        Answer first = this.createProject(creator, "website", "Website", person);
        Answer second = this.createProject(creator, "mobile", "Mobile", person);

        assertThat(first.status()).as(first.json().toString()).isEqualTo(201);
        assertThat(second.status()).isEqualTo(201);
        assertThat(first.data().path("status").asString()).isEqualTo("ACTIVE");
        Place created = this.place(first.id());
        assertThat(this.get(person, created.at("roles")).codes()).containsExactly("project-administrator");
        assertThat(this.get(person, created.at("groups")).codes()).isEmpty();
        assertThat(this.get(creator, created.at("roles")).status()).isEqualTo(403);
        assertThat(this.get(person, created.at("statements")).status()).isEqualTo(200);
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from organization_affiliations where user_id in (?, ?)",
                Integer.class,
                person,
                creator
            )
        ).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = { "nobody", "unknown", "suspended", "system" })
    @Tag("requirement:WORKSPACE-FR-0002")
    @Tag("requirement:AUTHORIZATION-FR-0019")
    @Tag("testcase:WORKSPACE-TC-0242:g6nbMIUd")
    @DisplayName("creates no Project without an administrator who may be one")
    void shouldCreateNothingWithoutEligibleAdministrator(String case_) {
        UUID[] administrators = switch (case_) {
            case "nobody" -> new UUID[0];
            case "unknown" -> new UUID[] { UUID.randomUUID() };
            case "suspended" -> {
                UUID suspended = this.person();
                this.jdbc.update("update users set status = 'SUSPENDED' where id = ?", suspended);
                yield new UUID[] { suspended };
            }
            default -> new UUID[] {
                this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class),
            };
        };
        UUID creator = this.organization.administrator();

        Answer refused = this.createProject(creator, "website", "Website", administrators);

        // An empty list is refused by the validation of the request, before anybody is looked up.
        assertThat(refused.status())
            .as(refused.json().toString())
            .isEqualTo(administrators.length == 0 ? 422 : 400);
        assertThat(this.projectCount()).isEqualTo(2);
        assertThat(this.createProject(creator, "website", "Website", this.person()).status()).isEqualTo(201);
    }

    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("testcase:WORKSPACE-TC-0245:H2wd6J9n")
    @DisplayName("keeps the key of an archived Project taken in its Organization only")
    void shouldKeepKeyOfArchivedProject() {
        UUID creator = this.organization.administrator();
        UUID id = this.createProject(creator, "website", "Website", this.person()).id();
        assertThat(this.archive(creator, id).status()).isEqualTo(200);

        Answer again = this.createProject(creator, "website", "Another", this.person());
        Answer elsewhere = this.call(
            this.otherOrganization.administrator(),
            "POST",
            this.otherOrganization.at("projects"),
            body("website", "Website", this.person())
        );

        assertThat(again.status()).isEqualTo(409);
        assertThat(elsewhere.status()).as(elsewhere.json().toString()).isEqualTo(201);
    }

    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("testcase:WORKSPACE-TC-0244:ujSMTWIW")
    @DisplayName("creates one Project when two requests use one key at once")
    void shouldCreateOneProjectForOneKey() {
        UUID creator = this.organization.administrator();
        UUID person = this.person();
        for (int round = 0; round < 5; round++) {
            String key = "website-" + round;
            var first = CompletableFuture.supplyAsync(() -> this.createProject(creator, key, "One", person));
            var second = CompletableFuture.supplyAsync(() -> this.createProject(creator, key, "Two", person));

            assertThat(List.of(first.join().status(), second.join().status())).containsExactlyInAnyOrder(201, 409);
        }
    }

    @ParameterizedTest
    @CsvSource({ "project", "parent", "other-organization", "instance" })
    @Tag("requirement:WORKSPACE-BR-0002")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @Tag("testcase:WORKSPACE-TC-0246:OnlPnOgB")
    @DisplayName("lets nobody without a Role in the Organization create, archive or restore its Projects")
    void shouldRefuseLifecycleWithoutOrganizationRole(String who) {
        UUID caller = switch (who) {
            case "project" -> this.project.administrator();
            case "other-organization" -> this.otherOrganization.administrator();
            case "parent" -> {
                this.jdbc.update(
                    "update organizations set parent_id = ? where id = ?",
                    this.otherOrganization.id(),
                    this.organization.id()
                );
                yield this.otherOrganization.administrator();
            }
            default -> this.administrator;
        };

        Answer created = this.createProject(caller, "website", "Website", this.person());
        Answer archived = this.archive(caller, this.project.id());
        Answer selected = this.call(
            caller,
            "POST",
            this.project.at("projects/" + this.project.id() + "/archive"),
            null
        );

        assertThat(List.of(created.status(), archived.status(), selected.status())).containsExactly(403, 403, 403);
        assertThat(this.projectCount()).isEqualTo(2);
        assertThat(this.archivedAt(this.project.id())).isNull();
        assertThat(this.archive(this.organization.administrator(), this.project.id()).status()).isEqualTo(200);
        assertThat(
            this.call(caller, "POST", this.organization.at("projects/" + this.project.id() + "/restore"), null).status()
        ).isEqualTo(403);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0001")
    @Tag("requirement:WORKSPACE-AC-0002")
    @Tag("testcase:WORKSPACE-TC-0247:n6PxVHoE")
    @DisplayName("treats a Project of another Organization as unknown")
    void shouldRefuseProjectUnderAnotherOrganization() {
        // The operator manages both Organizations.
        for (String operation : List.of("archive", "restore")) {
            Answer answer = this.call(
                this.operator,
                "POST",
                this.otherOrganization.at("projects/" + this.project.id() + "/" + operation),
                null
            );
            Answer unknown = this.call(
                this.operator,
                "POST",
                this.otherOrganization.at("projects/" + UUID.randomUUID() + "/" + operation),
                null
            );
            assertThat(answer.status()).isEqualTo(404).isEqualTo(unknown.status());
            assertThat(answer.json().path("error")).isEqualTo(unknown.json().path("error"));
        }
        assertThat(this.archivedAt(this.project.id())).isNull();
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0001")
    @Tag("requirement:WORKSPACE-AC-0003")
    @Tag("testcase:WORKSPACE-TC-0248:9DfCo-MB")
    @DisplayName("lists only the Projects of the selected Organization")
    void shouldListOnlyProjectsOfOrganization() {
        Answer answer = this.get(this.organization.administrator(), this.organization.at("projects"));

        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        assertThat(
            answer
                .data()
                .valueStream()
                .map(item -> item.path("id").asString())
                .toList()
        ).containsExactly(this.project.id().toString());
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("loads no Project for a person whose installed Roles open none")
    void shouldLoadNoProjectForPersonWithoutAccess() {
        AuthorizationPrincipal person = new AuthorizationPrincipal(this.person(), "person");

        assertThat(this.accessible.candidates(AccessScope.Type.PROJECT, person, ProjectPages.ANY)).isEmpty();
    }

    @Test
    @Tag("requirement:WORKSPACE-BR-0002")
    @Tag("requirement:AUTHORIZATION-BR-0039")
    @Tag("testcase:WORKSPACE-TC-0040:jsxQZyW-")
    @Tag("testcase:ACCESS-TC-0265:1w2NNUgA")
    @DisplayName("shows a new Project to its administrators and not to an Organization Administrator")
    void shouldGiveNoAccessThroughManagingProjects() {
        UUID creator = this.organization.administrator();
        UUID person = this.person();
        Place created = this.place(this.createProject(creator, "website", "Website", person).id());

        Answer mine = this.get(person, "/api/v0/me/projects");
        Answer theirs = this.get(creator, "/api/v0/me/projects");
        Answer shown = this.get(person, created.at("ui-access"));
        Answer hidden = this.get(creator, created.at("ui-access"));
        Answer unknown = this.get(creator, this.organization.at("ui-access") + "&projectId=" + UUID.randomUUID());

        assertThat(mine.data()).hasSize(1);
        JsonNode project = mine.data().get(0);
        assertThat(project.path("id").asString()).isEqualTo(created.id().toString());
        assertThat(project.path("organization").path("key").asString()).isEqualTo("first");
        assertThat(theirs.data()).isEmpty();
        assertThat(shown.status()).as(shown.json().toString()).isEqualTo(200);
        assertThat(hidden.status()).isEqualTo(403);
        assertThat(unknown.status()).isEqualTo(403);
        assertThat(this.get(creator, created.at("project-members")).status()).isEqualTo(403);
        assertThat(
            shown
                .data()
                .path("allowed")
                .valueStream()
                .map(part -> part.asString())
                .toList()
        ).contains("project-members.page");
        assertThat(this.archive(creator, created.id()).status()).isEqualTo(200);
        assertThat(
            this.call(creator, "POST", this.organization.at("projects/" + created.id() + "/restore"), null).status()
        ).isEqualTo(200);
        assertThat(this.get(creator, created.at("project-members")).status()).isEqualTo(403);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @Tag("requirement:WORKSPACE-AC-0005")
    @Tag("testcase:WORKSPACE-TC-0043:10y7yC_U")
    @Tag("testcase:WORKSPACE-TC-0044:Ep_RrM6v")
    @DisplayName("keeps an archived Project readable and unchangeable until it is restored")
    void shouldKeepArchivedProjectReadOnly() {
        UUID manager = this.organization.administrator();
        UUID member = this.project.administrator();
        assertThat(this.archive(manager, this.project.id()).status()).isEqualTo(200);

        Answer listed = this.get(manager, this.organization.at("projects"));
        Answer read = this.get(member, this.project.at("roles"));
        Answer change = this.call(
            member,
            "POST",
            this.project.at("roles"),
            Map.of("code", "readers", "displayName", "Readers")
        );
        Answer renamed = this.rename(manager, this.project.id(), "Renamed");

        assertThat(listed.data().get(0).path("status").asString()).isEqualTo("ARCHIVED");
        assertThat(read.status()).isEqualTo(200);
        assertThat(change.status()).isEqualTo(403);
        assertThat(renamed.status()).isEqualTo(409);
        String history = this.organization.at("projects/" + this.project.id() + "/history");
        assertThat(this.get(manager, history).data()).hasSize(1);

        Answer restored = this.call(
            manager,
            "POST",
            this.organization.at("projects/" + this.project.id() + "/restore"),
            null
        );

        assertThat(restored.data().path("status").asString()).isEqualTo("ACTIVE");
        assertThat(this.get(manager, history).data()).hasSize(2);
        assertThat(this.get(member, this.project.at("roles")).codes()).containsExactly("project-administrator");
        assertThat(
            this.call(
                member,
                "POST",
                this.project.at("roles"),
                Map.of("code", "readers", "displayName", "Readers")
            ).status()
        ).isEqualTo(201);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @DisplayName("makes the Projects of an archived Organization read-only")
    void shouldArchiveProjectsWithTheirOrganization() {
        this.jdbc.update("update organizations set archived_at = now() where id = ?", this.organization.id());

        Answer change = this.call(
            this.project.administrator(),
            "POST",
            this.project.at("roles"),
            Map.of("code", "readers", "displayName", "Readers")
        );

        assertThat(change.status()).isEqualTo(403);
        assertThat(this.get(this.project.administrator(), this.project.at("roles")).status()).isEqualTo(200);
        assertThat(
            this.createProject(this.organization.administrator(), "website", "Website", this.person()).status()
        ).isEqualTo(403);
        assertThat(this.rename(this.organization.administrator(), this.project.id(), "Renamed").status()).isEqualTo(
            403
        );
        assertThat(this.archive(this.organization.administrator(), this.project.id()).status()).isEqualTo(403);
        assertThat(this.get(this.organization.administrator(), this.organization.at("projects")).status()).isEqualTo(
            200
        );
    }

    @ParameterizedTest
    @ValueSource(strings = { "", "   ", "\u200B" })
    @Tag("requirement:GENERAL-FR-0006")
    @DisplayName("refuses a Project name that shows nothing")
    void shouldRefuseInvisibleName(String name) {
        Answer answer = this.rename(this.organization.administrator(), this.project.id(), name);

        assertThat(answer.status()).isEqualTo(400);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("records each effective change of a Project once")
    void shouldRecordProjectHistory() {
        UUID manager = this.organization.administrator();
        UUID id = this.createProject(manager, "website", "Website", this.person()).id();
        this.rename(manager, id, "Web");
        this.rename(manager, id, "Web");
        this.archive(manager, id);
        this.archive(manager, id);

        Answer history = this.get(manager, this.organization.at("projects/" + id + "/history"));

        assertThat(history.status()).as(history.json().toString()).isEqualTo(200);
        assertThat(history.data()).hasSize(3);
    }

    private static Map<String, Object> body(String key, String name, UUID... administrators) {
        return Map.of("key", key, "name", name, "administratorIds", new ArrayList<>(List.of(administrators)));
    }

    private Answer createProject(UUID by, String key, String name, UUID... administrators) {
        return this.call(by, "POST", this.organization.at("projects"), body(key, name, administrators));
    }

    private Answer rename(UUID by, UUID project, String name) {
        return this.call(by, "PATCH", this.organization.at("projects/" + project), Map.of("name", name));
    }

    private Answer archive(UUID by, UUID project) {
        return this.call(by, "POST", this.organization.at("projects/" + project + "/archive"), null);
    }

    private Place place(UUID project) {
        return new Place(
            AccessScope.project(project),
            this.organization.query() + "&projectId=" + project,
            this.organization.administrator()
        );
    }

    private int projectCount() {
        return Objects.requireNonNull(this.jdbc.queryForObject("select count(*) from projects", Integer.class));
    }

    private @Nullable Object archivedAt(UUID project) {
        return this.jdbc.queryForMap("select archived_at from projects where id = ?", project).get("archived_at");
    }
}
