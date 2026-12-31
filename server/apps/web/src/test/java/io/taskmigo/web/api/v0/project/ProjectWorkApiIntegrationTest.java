package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.ticket.discussion.application.api.CommentPurgeService;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.context.ApplicationContext;
import org.springframework.dao.DataIntegrityViolationException;

/// Keeps the work of each Project apart from that of its Organization and of other Projects.
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
@Tag("feature/search")
@Tag("feature/ticket-fields")
@Tag("feature/ticket-types")
@Tag("feature/tickets")
class ProjectWorkApiIntegrationTest extends ProjectWorkApiTestSupport {

    private final CommentPurgeService purge;

    ProjectWorkApiIntegrationTest(ApplicationContext context) {
        super(context);
        this.purge = context.getBean(CommentPurgeService.class);
    }

    /**
     * Verifies that lists, filters, sorting, totals and suggestions stay inside the selected scope.
     *
     * Given: an Organization and two of its Projects with a Field "score" of different types, a Type "task" and one
     * Ticket each.
     * Expect: each lists only its own work, filters and sorts by its own definition of the key, and describes only that
     * definition to an expression editor.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0002")
    @Tag("requirement:WORKSPACE-AC-0003")
    @DisplayName("lists, filters and describes only the work of the selected Organization or Project")
    @Tag("testcase:WORKSPACE-TC-0249:d-VqkPoi")
    @Tag("testcase:WORKSPACE-TC-0253:iST8EqS-")
    void shouldReturnOwnWorkWhenScopesUseSameKeys() {
        // Arrange
        List<Work> all = List.of(
            this.work(this.organization, "NUMBER", 5, "Organization ticket"),
            this.work(this.project, "STRING", "five", "First Project ticket"),
            this.work(this.sibling, "NUMBER", 7, "Sibling ticket")
        );

        // Act + Assert
        for (Work own : all) {
            Place place = own.place();
            UUID person = place.administrator();
            assertThat(this.listed(person, place, "tickets")).containsExactly(own.ticket().toString());
            assertThat(this.listed(person, place, "ticket-types")).containsExactly(own.type().toString());
            assertThat(this.listed(person, place, "ticket-fields")).containsExactly(own.field().toString());
            assertThat(this.total(person, at(place, "tickets", "sortBy", "score"))).isEqualTo(1);
            assertThat(this.total(person, at(place, "tickets", "filterBy", "object.status == \"OPEN\""))).isEqualTo(1);
        }
        assertThat(this.matching(this.organization, "object.score > 4")).isEqualTo(1);
        assertThat(this.matching(this.sibling, "object.score > 6")).isEqualTo(1);
        assertThat(this.matching(this.organization, "object.score > 6")).isZero();
        assertThat(this.matching(this.project, "object.score == \"five\"")).isEqualTo(1);
        assertThat(
            this.get(this.project.administrator(), at(this.project, "tickets", "filterBy", "object.score > 4")).status()
        ).isEqualTo(400);
        assertThat(this.schema(this.project)).isNotEqualTo(this.schema(this.sibling));
    }

    /**
     * Verifies that an identity of another scope is treated as unknown.
     *
     * Given: work of an owner and of a selected scope, and somebody who may work in both.
     * Expect: every read and change of the owner's work through the selected scope answers with the status and error code
     * of a random identity, and nothing is stored.
     */
    @ParameterizedTest(name = "{0} through {1}")
    @CsvSource({ "project, organization", "organization, project", "project, sibling", "project, otherProject" })
    @Tag("requirement:WORKSPACE-FR-0001")
    @Tag("requirement:WORKSPACE-AC-0003")
    @DisplayName("answers for the work of another scope as for unknown work")
    @Tag("testcase:WORKSPACE-TC-0250:-LZ0YxQN")
    void shouldAnswerAsUnknownWhenIdentityBelongsToOtherScope(String owner, String selected) {
        // Arrange
        Place place = this.named(selected);
        Work own = this.work(place, "NUMBER", 5, "Selected ticket");
        Work foreign = this.work(this.named(owner), "NUMBER", 7, "Foreign ticket");
        String before = this.read(foreign);
        Map<String, @Nullable Object> stored = this.storedWork();

        // Act
        Map<String, Answer> answers = this.address(this.operator, place, own, foreign);
        Map<String, Answer> unknown = this.address(this.operator, place, own, unknown(place));

        // Assert
        assertThat(answers).allSatisfy((request, answer) -> {
            assertThat(answer.status()).as(request).isBetween(400, 499);
            Answer expected = Objects.requireNonNull(unknown.get(request));
            assertThat(answer.status()).as(request).isEqualTo(expected.status());
            assertThat(answer.json().path("error").path("code"))
                .as(request)
                .isEqualTo(expected.json().path("error").path("code"));
        });
        assertThat(this.storedWork()).isEqualTo(stored);
        assertThat(this.read(foreign)).isEqualTo(before);
    }

    /**
     * Verifies that no definition is used across scopes.
     *
     * Given: work of an Organization, of its Project and of a sibling Project.
     * Expect: a Ticket with a Type of another scope and a Type or Template with a Field of another scope are refused, in
     * every direction, and nothing is stored.
     */
    @ParameterizedTest(name = "{0} using {1}")
    @CsvSource({ "project, organization", "organization, project", "project, sibling", "sibling, project" })
    @Tag("requirement:WORKSPACE-BR-0002")
    @DisplayName("uses no Type or Field of another scope")
    @Tag("testcase:WORKSPACE-TC-0251:8YzU7Lkl")
    void shouldRefuseDefinitionsOfOtherScope(String using, String used) {
        // Arrange
        Work own = this.work(this.named(using), "NUMBER", 5, "Own ticket");
        Work foreign = this.work(this.named(used), "NUMBER", 7, "Foreign ticket");
        Map<String, @Nullable Object> stored = this.storedWork();
        UUID person = this.operator;
        Place place = own.place();

        // Act
        List<Answer> answers = List.of(
            this.call(person, "POST", place.at("tickets"), ticket(foreign.type(), "Borrowed", Map.of())),
            this.call(person, "POST", place.at("ticket-types"), type("borrowed", foreign.field())),
            this.call(
                person,
                "POST",
                place.at("ticket-types/" + own.type() + "/templates"),
                Map.of(
                    "expectedTemplateVersionId",
                    own.template(),
                    "fields",
                    List.of(Map.of("fieldId", foreign.field(), "required", false))
                )
            )
        );

        // Assert
        assertThat(answers).allSatisfy(answer ->
            assertThat(answer.status()).as(answer.json().toString()).isBetween(400, 499)
        );
        assertThat(this.storedWork()).isEqualTo(stored);
    }

    /**
     * Verifies that the database itself keeps a Ticket and its Type in one scope.
     *
     * Given: work of an Organization and of its Project.
     * Expect: moving either Ticket to the Type of the other scope violates a constraint.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0002")
    @DisplayName("keeps a Ticket and its Type in one scope in the database")
    @Tag("testcase:WORKSPACE-TC-0252:FLsBeO28")
    void shouldRefuseCrossScopeTypeInDatabase() {
        // Arrange
        Work organizationWork = this.work(this.organization, "NUMBER", 5, "Organization ticket");
        Work projectWork = this.work(this.project, "NUMBER", 7, "Project ticket");

        // Act + Assert
        for (List<Work> pair : List.of(
            List.of(projectWork, organizationWork),
            List.of(organizationWork, projectWork)
        )) {
            assertThatThrownBy(() ->
                this.jdbc.update(
                    "update tickets set ticket_type_id = ? where id = ?",
                    pair.getLast().type(),
                    pair.getFirst().ticket()
                )
            )
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("fk_tickets_ticket_type");
        }
    }

    /**
     * Verifies that a key is registered once in a scope, also by two requests at once.
     *
     * Given: an Organization with Projects.
     * Expect: of two registrations of one Field key or Type key at once in one scope, one is created and one conflicts,
     * and the same key is still free in the other scopes.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0002")
    @Tag("requirement:TICKET-FIELD-FR-0006")
    @DisplayName("registers one Field and one Type for one key of a scope")
    @Tag("testcase:WORKSPACE-TC-0254:pUP7AplK")
    void shouldRegisterOneDefinitionForOneKey() {
        for (Place place : List.of(this.organization, this.project, this.sibling)) {
            UUID person = place.administrator();
            var first = CompletableFuture.supplyAsync(() ->
                this.call(person, "POST", place.at("ticket-fields"), field("score", "NUMBER"))
            );
            var second = CompletableFuture.supplyAsync(() ->
                this.call(person, "POST", place.at("ticket-fields"), field("score", "STRING"))
            );
            List<Answer> fields = List.of(first.join(), second.join());

            assertThat(fields).extracting(Answer::status).containsExactlyInAnyOrder(201, 409);
            UUID registered = fields
                .stream()
                .filter(answer -> answer.status() == 201)
                .findFirst()
                .orElseThrow()
                .id();
            var third = CompletableFuture.supplyAsync(() ->
                this.call(person, "POST", place.at("ticket-types"), type("task", registered))
            );
            var fourth = CompletableFuture.supplyAsync(() ->
                this.call(person, "POST", place.at("ticket-types"), type("task", registered))
            );

            assertThat(List.of(third.join().status(), fourth.join().status())).containsExactlyInAnyOrder(201, 409);
        }
    }

    /**
     * Verifies that a change of a definition stays in its scope.
     *
     * Given: an Organization and its Project with a Field and a Type under the same keys.
     * Expect: renaming, archiving and a new Template in one leave the other as it was, in both directions.
     */
    @ParameterizedTest(name = "change in {0}")
    @CsvSource({ "organization, project", "project, organization" })
    @Tag("requirement:WORKSPACE-BR-0002")
    @DisplayName("changes the definitions of one scope only")
    @Tag("testcase:WORKSPACE-TC-0255:29qZedWt")
    void shouldKeepOtherScopeWhenDefinitionChanges(String changed, String kept) {
        // Arrange
        Work target = this.work(this.named(changed), "NUMBER", 5, "Changed ticket");
        Work other = this.work(this.named(kept), "NUMBER", 7, "Kept ticket");
        String before = this.read(other);

        // Act
        Map<String, Answer> answers = this.changes(target.place().administrator(), target.place(), target, target);

        // Assert
        assertThat(Objects.requireNonNull(answers.get("Type")).status()).isEqualTo(200);
        assertThat(Objects.requireNonNull(answers.get("Field")).status()).isEqualTo(200);
        assertThat(Objects.requireNonNull(answers.get("Template")).status()).isEqualTo(201);
        assertThat(this.read(other)).isEqualTo(before);
    }

    /**
     * Verifies that a new Project inherits nothing.
     *
     * Given: an Organization with work, a Group and a Role, and a Project created afterwards.
     * Expect: the Project has no work, Fields, Types, Groups or other Roles, and its administrator can create them.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @Tag("requirement:WORKSPACE-AC-0005")
    @DisplayName("starts a Project without any work of its Organization")
    @Tag("testcase:WORKSPACE-TC-0256:9ez_9kcz")
    void shouldStartEmptyWhenProjectIsCreated() {
        // Arrange
        this.work(this.organization, "NUMBER", 5, "Organization ticket");
        this.group(this.organization, "team", this.role(this.organization, "reader"));

        // Act
        Place created = this.project(this.organization, "fresh");

        // Assert
        UUID person = created.administrator();
        for (String resource : List.of("tickets", "ticket-types", "ticket-fields", "groups")) {
            assertThat(this.listed(person, created, resource))
                .as(resource)
                .isEmpty();
        }
        assertThat(this.get(person, created.at("roles")).codes()).containsExactly("project-administrator");
        this.work(created, "STRING", "own", "Project ticket");
    }

    /**
     * Verifies that a Project administrator works in the Project and nowhere else.
     *
     * Given: somebody with only the administrator Role of a Project.
     * Expect: they work with everything of the Project, and each read and change for its Organization or a sibling
     * Project answers 403 without data.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0002")
    @Tag("requirement:WORKSPACE-AC-0003")
    @DisplayName("gives a Project administrator the work of the Project only")
    @Tag("testcase:WORKSPACE-TC-0257:Y305eW3x")
    void shouldRefuseProjectAdministratorOutsideTheProject() {
        // Arrange
        Work own = this.work(this.project, "NUMBER", 5, "Own ticket");
        List<Work> others = List.of(
            this.work(this.organization, "NUMBER", 7, "Secret organization ticket"),
            this.work(this.sibling, "NUMBER", 9, "Secret sibling ticket")
        );
        this.read(own);
        UUID person = this.project.administrator();
        Map<String, @Nullable Object> stored = this.storedWork();

        // Act + Assert
        for (Work other : others) {
            assertThat(this.address(person, other.place(), other, other)).allSatisfy((request, answer) -> {
                assertRefused(request, answer);
                assertThat(answer.json().toString()).as(request).doesNotContain("Secret");
            });
        }
        assertThat(this.storedWork()).isEqualTo(stored);
    }

    /**
     * Verifies that managing Projects gives no access to their work.
     *
     * Given: an Organization Administrator who is not named as administrator of a Project with work.
     * Expect: every list, read, change and history of the Project answers 403 without data.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0002")
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("gives an Organization Administrator no work of its Projects")
    @Tag("testcase:WORKSPACE-TC-0258:2EclFnzk")
    void shouldRefuseOrganizationAdministratorInProject() {
        // Arrange
        Work work = this.work(this.project, "NUMBER", 5, "Secret ticket");
        UUID person = this.organization.administrator();
        Map<String, @Nullable Object> stored = this.storedWork();

        // Act
        Map<String, Answer> answers = this.address(person, this.project, work, work);
        for (String resource : List.of("tickets", "ticket-types", "ticket-fields", "groups", "roles", "statements")) {
            answers.put("GET " + resource, this.get(person, this.project.at(resource)));
        }

        // Assert
        assertThat(answers).allSatisfy((request, answer) -> {
            assertRefused(request, answer);
            assertThat(answer.json().toString()).as(request).doesNotContain("Secret");
        });
        assertThat(this.storedWork()).isEqualTo(stored);
    }

    /**
     * Verifies that a selection which names no Project never falls back.
     *
     * Given: work in the default Organization and a Project of another Organization.
     * Expect: each wrong or unreachable selection answers 403 for reads and changes, without data, and stores nothing.
     */
    @ParameterizedTest
    @CsvSource({
        "without-organization",
        "of-another-organization",
        "unknown",
        "malformed",
        "empty",
        "repeated",
        "without-access",
    })
    @Tag("requirement:WORKSPACE-FR-0001")
    @Tag("requirement:WORKSPACE-AC-0004")
    @DisplayName("refuses a selection that names no reachable Project")
    @Tag("testcase:WORKSPACE-TC-0259:JcnluBR8")
    void shouldRefuseSelectionThatNamesNoReachableProject(String case_) {
        // Arrange
        Work work = this.work(this.defaultOrganization(), "NUMBER", 5, "Default ticket");
        String organization = "?organizationId=" + this.organization.id();
        String query = switch (case_) {
            case "without-organization" -> "?projectId=" + this.project.id();
            case "of-another-organization" -> organization + "&projectId=" + this.otherProject.id();
            case "unknown" -> organization + "&projectId=" + UUID.randomUUID();
            case "malformed" -> organization + "&projectId=one";
            case "empty" -> organization + "&projectId=";
            case "repeated" -> this.project.query() + "&projectId=" + this.project.id();
            default -> this.sibling.query();
        };
        UUID person = case_.equals("without-access") ? this.project.administrator() : this.operator;
        Place selected = new Place(this.project.scope(), query, person);
        Map<String, @Nullable Object> stored = this.storedWork();

        // Act
        Map<String, Answer> answers = this.address(person, selected, work, work);
        for (String resource : List.of("tickets", "ticket-types", "ticket-fields")) {
            answers.put("GET " + resource, this.get(person, selected.at(resource)));
        }

        // Assert
        assertThat(answers).allSatisfy((request, answer) -> {
            // An existing Project answers for the history like for an unknown Ticket; a wrong selection like any other.
            if (case_.equals("without-access")) {
                assertRefused(request, answer);
            } else {
                assertThat(answer.status()).as(request).isEqualTo(403);
            }
            assertThat(answer.json().toString()).as(request).doesNotContain("Default ticket");
        });
        assertThat(this.storedWork()).isEqualTo(stored);
    }

    /**
     * Verifies that a Statement for every Project and one for every Organization stay in their own kind of scope.
     *
     * Given: somebody with a Role of the Instance whose Statements allow listing Tickets in every Project, and then also
     * in every Organization, each alone and then both with a Deny of one of the two kinds.
     * Expect: an Allow counts in its kind of place only, and a Deny takes away that kind and leaves the other.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0032")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @DisplayName("decides work by Statements of every Project in Projects only")
    @Tag("testcase:WORKSPACE-TC-0260:icm28U43")
    void shouldApplyStatementsToTheirKindOfScope() {
        // Arrange
        this.work(this.organization, "NUMBER", 5, "Organization ticket");
        this.work(this.project, "NUMBER", 7, "Project ticket");
        Place everywhere = new Place(this.instance.scope(), this.instance.query(), this.operator);
        String tickets = "/api/v0/tickets";
        UUID projects = this.role(
            everywhere,
            "projects-reader",
            this.create(
                this.operator,
                everywhere,
                "statements",
                applying(request("projects_request", "allow", "GET", tickets), "every_project")
            ),
            this.create(
                this.operator,
                everywhere,
                "statements",
                applying(object("projects_object", "allow", "GET", tickets, "true"), "every_project")
            )
        );
        UUID organizations = this.role(
            everywhere,
            "organizations-reader",
            this.create(
                this.operator,
                everywhere,
                "statements",
                applying(request("organizations_request", "allow", "GET", tickets), "every_organization")
            ),
            this.create(
                this.operator,
                everywhere,
                "statements",
                applying(object("organizations_object", "allow", "GET", tickets, "true"), "every_organization")
            )
        );
        UUID deniedInProjects = this.role(
            everywhere,
            "projects-denied",
            this.create(
                this.operator,
                everywhere,
                "statements",
                applying(request("projects_deny", "deny", "GET", tickets), "every_project")
            )
        );
        UUID deniedInOrganizations = this.role(
            everywhere,
            "organizations-denied",
            this.create(
                this.operator,
                everywhere,
                "statements",
                applying(request("organizations_deny", "deny", "GET", tickets), "every_organization")
            )
        );
        List<Place> places = List.of(this.project, this.otherProject, this.organization);

        // Act + Assert
        assertThat(this.tickets(this.person(projects), places)).containsExactly(200, 200, 403);
        assertThat(this.tickets(this.person(organizations), places)).containsExactly(403, 403, 200);
        assertThat(this.tickets(this.person(projects, organizations, deniedInProjects), places)).containsExactly(
            403,
            403,
            200
        );
        assertThat(this.tickets(this.person(projects, organizations, deniedInOrganizations), places)).containsExactly(
            200,
            200,
            403
        );
    }

    /// Returns what listing Tickets answers in each place.
    private List<Integer> tickets(UUID person, List<Place> places) {
        return places
            .stream()
            .map(place -> this.get(person, place.at("tickets")).status())
            .toList();
    }

    /**
     * Verifies that the history of a Ticket of a Project belongs to its creator.
     *
     * Given: a member of a Project who may create and read Tickets there and has created one.
     * Expect: they read its history, and the administrator of the Project is refused like for an unknown Ticket.
     */
    @Test
    @Tag("requirement:AUDIT-FR-0012")
    @DisplayName("shows the history of a Ticket of a Project to its creator only")
    @Tag("testcase:WORKSPACE-TC-0261:ccwb_rKn")
    void shouldShowHistoryToTheCreatorOnly() {
        // Arrange
        Work work = this.work(this.project, "NUMBER", 5, "Administrator ticket");
        String tickets = "/api/v0/tickets";
        UUID role = this.role(
            this.project,
            "reporter",
            this.create(
                this.project.administrator(),
                this.project,
                "statements",
                request("reporter_request", "allow", "*", tickets + "(/.*)?")
            ),
            this.create(
                this.project.administrator(),
                this.project,
                "statements",
                object("reporter_object", "allow", "GET", tickets + "/[^/]+", "true")
            )
        );
        UUID creator = this.person();
        assertThat(this.grant(this.project.administrator(), this.project, creator, role).status()).isEqualTo(200);
        UUID created = this.create(creator, this.project, "tickets", ticket(work.type(), "Reported", Map.of()));
        String history = this.project.at("tickets/" + created + "/history");

        // Act
        Answer own = this.get(creator, history);
        Answer foreign = this.get(this.project.administrator(), history);
        Answer unknown = this.get(
            this.project.administrator(),
            this.project.at("tickets/" + UUID.randomUUID() + "/history")
        );

        // Assert
        assertThat(own.status()).as(own.json().toString()).isEqualTo(200);
        assertThat(foreign.status()).isEqualTo(404);
        assertThat(foreign.json().path("error").path("code")).isEqualTo(unknown.json().path("error").path("code"));
    }

    /**
     * Verifies that the address of created work can be followed.
     *
     * Given: a Type, a Ticket and a discussion created in a Project.
     * Expect: each answer names an address with the Organization and the Project that reads the created work.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0001")
    @DisplayName("names an address in the same Project for created work")
    @Tag("testcase:WORKSPACE-TC-0262:kA_swucO")
    void shouldNameReadableLocationWhenProjectWorkIsCreated() {
        // Arrange
        Work work = this.work(this.project, "NUMBER", 5, "First ticket");
        UUID person = this.project.administrator();

        // Act
        List<String> locations = List.of(
            this.location(person, this.project.at("ticket-types"), type("bug", work.field())),
            this.location(person, this.project.at("tickets"), ticket(work.type(), "New", Map.of())),
            this.location(
                person,
                this.project.at("tickets/" + work.ticket() + "/discussions"),
                Map.of("title", "New", "description", "New")
            )
        );

        // Assert
        assertThat(locations).allSatisfy(location -> {
            assertThat(location).contains("organizationId=" + this.organization.id(), "projectId=" + this.project.id());
            assertThat(this.get(person, location).status()).as(location).isEqualTo(200);
        });
    }

    /**
     * Verifies that one of two Template activations from the same version wins in a Project.
     *
     * Given: a Type of a Project and one with the same key of its Organization.
     * Expect: of two activations at once, one is created and one conflicts, and the Templates of the Organization stay.
     */
    @Test
    @Tag("requirement:TICKET-TEMPLATE-AC-0002")
    @DisplayName("activates one of two Templates of a Project")
    @Tag("testcase:WORKSPACE-TC-0263:2Gjn6-O6")
    void shouldActivateOneOfTwoTemplates() {
        // Arrange
        Work organizationWork = this.work(this.organization, "NUMBER", 5, "Organization ticket");
        Work work = this.work(this.project, "NUMBER", 7, "Project ticket");
        String before = this.read(organizationWork);
        String templates = this.project.at("ticket-types/" + work.type() + "/templates");
        Map<String, Object> next = Map.of(
            "expectedTemplateVersionId",
            work.template(),
            "fields",
            List.of(Map.of("fieldId", work.field(), "required", true))
        );

        // Act
        var first = CompletableFuture.supplyAsync(() ->
            this.call(this.project.administrator(), "POST", templates, next)
        );
        var second = CompletableFuture.supplyAsync(() ->
            this.call(this.project.administrator(), "POST", templates, next)
        );

        // Assert
        assertThat(List.of(first.join().status(), second.join().status())).containsExactlyInAnyOrder(201, 409);
        assertThat(this.read(organizationWork)).isEqualTo(before);
    }

    /**
     * Verifies that losing the last grant in a Project ends the access there and nowhere else.
     *
     * Given: somebody who administers a Project and its sibling and has a Role in the Organization.
     * Expect: once the Project takes the Role back, reads and changes there answer 403, and the others still work.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0001")
    @DisplayName("refuses work as soon as the last grant in the Project is gone")
    @Tag("testcase:WORKSPACE-TC-0264:It_6Nb0s")
    void shouldRefuseWorkWhenLastGrantIsGone() {
        // Arrange
        Work work = this.work(this.project, "NUMBER", 5, "Project ticket");
        UUID person = this.person();
        for (Place place : List.of(this.project, this.sibling, this.organization)) {
            assertThat(
                this.grant(place.administrator(), place, person, this.administratorRole(place)).status()
            ).isEqualTo(200);
        }
        String ticket = this.project.at("tickets/" + work.ticket());
        assertThat(this.get(person, ticket).status()).isEqualTo(200);

        // Act
        assertThat(this.grant(this.project.administrator(), this.project, person).status()).isEqualTo(200);

        // Assert
        assertThat(this.get(person, ticket).status()).isEqualTo(403);
        assertThat(this.call(person, "PATCH", ticket, Map.of("title", "Late")).status()).isEqualTo(403);
        assertThat(this.get(person, this.sibling.at("tickets")).status()).isEqualTo(200);
        assertThat(this.get(person, this.organization.at("tickets")).status()).isEqualTo(200);
    }

    /**
     * Verifies that archived work of a Project can be read but not changed.
     *
     * Given: a Project with work that is then archived, also in the default Organization, and a System Operator.
     * Expect: every read answers as before, every change answers 409 and stores nothing, its Organization and sibling
     * stay changeable, and restoring accepts the change again.
     */
    @ParameterizedTest(name = "in {0}")
    @CsvSource({ "another", "default" })
    @Tag("requirement:WORKSPACE-FR-0002")
    @Tag("requirement:WORKSPACE-AC-0005")
    @DisplayName("keeps the work of an archived Project readable and unchanged")
    @Tag("testcase:WORKSPACE-TC-0265:4c4E3dag")
    @Tag("testcase:WORKSPACE-TC-0266:Zo79iVBY")
    @Tag("testcase:WORKSPACE-TC-0270:Z-Q7RmkJ")
    void shouldRefuseChangesWhenProjectIsArchived(String organizationName) {
        // Arrange
        Place parent = organizationName.equals("default") ? this.defaultOrganization() : this.organization;
        Place closing = this.project(parent, "closing");
        Place open = this.project(parent, "open");
        Work work = this.work(closing, "NUMBER", 5, "Kept ticket");
        Work parentWork = this.work(parent, "NUMBER", 7, "Organization ticket");
        Work openWork = this.work(open, "NUMBER", 9, "Sibling ticket");
        String before = this.read(work);
        this.archiveProject(parent, closing);
        Map<String, @Nullable Object> stored = this.storedWork();

        // Act
        Map<String, Answer> byAdministrator = this.changes(closing.administrator(), closing, work, work);
        Map<String, Answer> byOperator = this.changes(this.operator, closing, work, work);

        // Assert
        for (Map<String, Answer> answers : List.of(byAdministrator, byOperator)) {
            assertThat(answers).allSatisfy((request, answer) ->
                assertThat(answer.status())
                    .as(request + " " + answer.json())
                    .isEqualTo(409)
            );
        }
        assertThat(this.storedWork()).isEqualTo(stored);
        assertThat(this.read(work)).isEqualTo(before);
        assertThat(this.matching(closing, "object.score == 5")).isEqualTo(1);
        for (Work changeable : List.of(parentWork, openWork)) {
            Place place = changeable.place();
            assertThat(
                this.call(
                    place.administrator(),
                    "PATCH",
                    place.at("tickets/" + changeable.ticket()),
                    Map.of("title", "Changed")
                ).status()
            ).isEqualTo(200);
            this.role(place, "added-" + changeable.ticket());
        }

        assertThat(
            this.call(parent.administrator(), "POST", parent.at("projects/" + closing.id() + "/restore"), null).status()
        ).isEqualTo(200);
        assertThat(
            this.call(
                closing.administrator(),
                "PATCH",
                closing.at("tickets/" + work.ticket()),
                Map.of("title", "Changed")
            ).status()
        ).isEqualTo(200);
    }

    /**
     * Verifies that the work of an active Project follows its archived Organization.
     *
     * Given: work in a Project whose Organization is then archived while the Project stays active.
     * Expect: every read answers as before, every change answers 409 and stores nothing, and after the Organization is
     * restored the change is accepted.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("testcase:WORKSPACE-TC-0291:0dFZE7bW")
    @DisplayName("keeps the work of a Project of an archived Organization readable and unchanged")
    void shouldRefuseChangesWhenOrganizationOfProjectIsArchived() {
        // Arrange
        Work work = this.work(this.project, "NUMBER", 5, "Kept ticket");
        String before = this.read(work);
        String organizationAddress = "/api/v0/organizations/" + this.organization.id();
        assertThat(this.call(this.operator, "POST", organizationAddress + "/archive", null).status()).isEqualTo(200);
        Map<String, @Nullable Object> stored = this.storedWork();

        // Act
        Map<String, Answer> byAdministrator = this.changes(this.project.administrator(), this.project, work, work);
        Map<String, Answer> byOperator = this.changes(this.operator, this.project, work, work);

        // Assert
        for (Map<String, Answer> answers : List.of(byAdministrator, byOperator)) {
            assertThat(answers).allSatisfy((request, answer) ->
                assertThat(answer.status())
                    .as(request + " " + answer.json())
                    .isEqualTo(409)
            );
        }
        assertThat(this.storedWork()).isEqualTo(stored);
        assertThat(this.read(work)).isEqualTo(before);
        assertThat(this.call(this.operator, "POST", organizationAddress + "/restore", null).status()).isEqualTo(200);
        assertThat(
            this.call(
                this.project.administrator(),
                "PATCH",
                this.project.at("tickets/" + work.ticket()),
                Map.of("title", "Changed")
            ).status()
        ).isEqualTo(200);
    }

    /**
     * Verifies that archiving does not extend how long the text of a deleted comment of a Project is kept.
     *
     * Given: an archived Project with a deleted comment whose retention time ended.
     * Expect: the removal takes its text.
     */
    @Test
    @Tag("requirement:TICKET-FR-0015")
    @DisplayName("removes an expired comment of an archived Project")
    @Tag("testcase:WORKSPACE-TC-0271:DzchvQdQ")
    void shouldPurgeExpiredCommentWhenProjectIsArchived() {
        // Arrange
        Work work = this.work(this.project, "NUMBER", 5, "Kept ticket");
        this.jdbc.update(
            "update ticket_comments set expires_at = current_timestamp where id = ?",
            work.deletedComment()
        );
        this.archiveProject(this.organization, this.project);

        // Act
        int purged = this.purge.purgeExpired();

        // Assert
        assertThat(purged).isEqualTo(1);
    }

    /**
     * Verifies that a change which races the archiving of its Project is stored completely or not at all.
     *
     * Given: a Project with a Type.
     * Expect: each Ticket that is created while the Project is archived either is stored with status 201 or refused with
     * 409, and none is stored after the archiving answered.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("stores a change completely or not at all while the Project is archived")
    @Tag("testcase:WORKSPACE-TC-0267:4MYhd4oY")
    void shouldStoreCompletelyOrRefuseWhileArchiving() {
        // Arrange
        Work work = this.work(this.project, "NUMBER", 5, "First ticket");
        UUID person = this.project.administrator();
        List<CompletableFuture<Answer>> changes = new ArrayList<>();

        // Act
        for (int index = 0; index < 8; index++) {
            changes.add(
                CompletableFuture.supplyAsync(() ->
                    this.call(person, "POST", this.project.at("tickets"), ticket(work.type(), "Racing", Map.of()))
                )
            );
        }
        this.archiveProject(this.organization, this.project);
        int afterArchiving = this.ticketCount(this.project);
        long created = changes
            .stream()
            .map(CompletableFuture::join)
            .peek(answer -> assertThat(answer.status()).isIn(201, 409))
            .filter(answer -> answer.status() == 201)
            .count();

        // Assert
        assertThat(this.ticketCount(this.project))
            .isEqualTo(afterArchiving)
            .isEqualTo(1 + (int) created);
    }

    /**
     * Verifies that deleting a person ends their grants also in an archived Project.
     *
     * Given: a person with a Role in a Project that is then archived.
     * Expect: deleting the person removes that grant.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @DisplayName("ends the grants of a deleted person in an archived Project")
    @Tag("testcase:WORKSPACE-TC-0272:ugwAKTR2")
    void shouldEndGrantsWhenPersonOfArchivedProjectIsDeleted() {
        // Arrange
        UUID person = this.api()
            .users()
            .create(new CreateUserRequest(unique("leaving"), Set.of(), "Some", "Person", List.of(), List.of()));
        assertThat(
            this.grant(
                this.project.administrator(),
                this.project,
                person,
                this.administratorRole(this.project)
            ).status()
        ).isEqualTo(200);
        this.archiveProject(this.organization, this.project);

        // Act
        Answer deleted = this.call(this.operator, "DELETE", "/api/v0/users/" + person, null);

        // Assert
        assertThat(deleted.status()).as(deleted.json().toString()).isEqualTo(200);
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from subject_role_bindings where subject_id = ?",
                Integer.class,
                person
            )
        ).isZero();
    }

    /// Refused without data. The history answers like that of an unknown Ticket, because every User may ask for the
    /// history of their own Tickets.
    private static void assertRefused(String request, Answer answer) {
        assertThat(answer.status())
            .as(request)
            .isEqualTo(request.endsWith("/history") ? 404 : 403);
    }

    private Place named(String name) {
        return Stream.of(name)
            .map(
                value ->
                    switch (value) {
                        case "organization" -> this.organization;
                        case "project" -> this.project;
                        case "sibling" -> this.sibling;
                        case "otherProject" -> this.otherProject;
                        default -> throw new IllegalArgumentException(value);
                    }
            )
            .findFirst()
            .orElseThrow();
    }

    private UUID administratorRole(Place place) {
        String code = place.scope().type() + "-administrator";
        return this.get(place.administrator(), place.at("roles"))
            .data()
            .valueStream()
            .filter(role -> role.path("code").asString().equalsIgnoreCase(code))
            .map(role -> UUID.fromString(role.path("id").asString()))
            .findFirst()
            .orElseThrow();
    }

    private void archiveProject(Place organization, Place project) {
        Answer answer = this.call(
            organization.administrator(),
            "POST",
            organization.at("projects/" + project.id() + "/archive"),
            null
        );
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
    }

    private int ticketCount(Place place) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select count(*) from tickets where project_id = ?", Integer.class, place.id())
        );
    }

    private int total(UUID person, String path) {
        Answer answer = this.get(person, path);
        assertThat(answer.status())
            .as(path + " " + answer.json())
            .isEqualTo(200);
        return answer.json().path("meta").path("pagination").path("offset").path("totalItems").asInt();
    }

    private int matching(Place place, String filter) {
        return this.total(place.administrator(), at(place, "tickets", "filterBy", filter));
    }

    private String schema(Place place) {
        Answer answer = this.get(place.administrator(), at(place, "language/schema", "context", "tickets.list"));
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        return answer.data().toString();
    }

    /// Creates something and returns the address that the answer names.
    private String location(UUID person, String path, Map<String, ?> body) {
        try {
            HttpResponse<Void> response = HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + this.port() + path))
                    .header("Authorization", "Bearer " + this.token(person))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)))
                    .build(),
                HttpResponse.BodyHandlers.discarding()
            );
            assertThat(response.statusCode()).isEqualTo(201);
            return response.headers().firstValue("Location").orElseThrow();
        } catch (IOException exception) {
            throw new IllegalStateException(exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }
}
