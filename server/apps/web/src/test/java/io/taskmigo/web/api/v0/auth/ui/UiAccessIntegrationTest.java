package io.taskmigo.web.api.v0.auth.ui;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.core.io.ByteArrayResource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Reads through the real API what people may see, with a user interface of a few fixed parts and one family.
@Import(UiAccessIntegrationTest.Parts.class)
class UiAccessIntegrationTest extends AccessScopeTestSupport {

    private static final String PAGE = "tickets.page";
    private static final String EDIT = "tickets.detail.actions.edit";
    private static final String SALARY = "tickets.detail.custom-fields.salary";

    UiAccessIntegrationTest(ApplicationContext context) {
        super(context);
    }

    /// Given: two people of one Organization who may call the same operations, and UI Statements of which only one
    /// person's allows an action.
    /// Expect: each gets their own parts, and taking the Role away removes them from the next answer.
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0025")
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("answers each user with their own parts and forgets a revoked grant")
    void shouldAnswerEachUserWithTheirOwnParts() {
        // Arrange
        UUID reads = this.statement(
            this.organization,
            request("read-work", "allow", "GET", "/api/v0/(tickets|groups)")
        );
        UUID page = this.statement(this.organization, ui("see-page", "allow", PAGE));
        UUID edit = this.statement(this.organization, ui("see-edit", "allow", EDIT));
        UUID viewer = this.role(this.organization, "viewer", reads, page);
        UUID editor = this.role(this.organization, "editor", reads, page, edit);
        UUID ann = this.person();
        UUID bob = this.person();
        UUID administrator = this.organization.administrator();
        this.grant(administrator, this.organization, ann, viewer);
        this.grant(administrator, this.organization, bob, editor);

        // Act + Assert
        assertThat(this.allowed(ann, this.organization)).containsExactly(PAGE);
        assertThat(this.allowed(bob, this.organization)).containsExactly(EDIT, PAGE);
        this.grant(administrator, this.organization, bob);
        this.grant(administrator, this.organization, bob, viewer);
        assertThat(this.allowed(bob, this.organization)).containsExactly(PAGE);
    }

    /// Given: a person with UI Allows in one Organization and, through a Role of the Instance, in the Instance, and a
    /// person without any Role.
    /// Expect: an Organization gives only what counts there, an Instance grant counts there only when its Statement says
    /// so, an Organization the person cannot open answers like an unknown one, and no Role gives an empty list.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0039")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @Tag("testcase:ACCESS-TC-0191:w5prXVy3")
    @Tag("testcase:ACCESS-TC-0192:mIbXx1-J")
    @DisplayName("gives nothing across organizations and refuses one that cannot be opened")
    void shouldGiveNothingAcrossOrganizations() {
        // Arrange
        UUID reads = this.statement(this.organization, request("read-work", "allow", "GET", "/api/v0/groups"));
        UUID page = this.statement(this.organization, ui("see-page", "allow", PAGE));
        UUID member = this.role(this.organization, "member", reads, page);
        UUID instanceWide = this.statement(this.instance(), ui("see-people-and-edit", "allow", "*"));
        UUID instanceRole = this.instanceRole("instance-viewer", instanceWide);
        UUID ann = this.person(instanceRole);
        this.grant(this.organization.administrator(), this.organization, ann, member);
        UUID nobody = this.person();

        // Act + Assert
        assertThat(this.allowed(ann, this.instance())).containsExactly("people.page");
        assertThat(this.allowed(ann, this.organization)).containsExactly(PAGE);
        assertThat(this.allowed(nobody, this.instance())).isEmpty();

        Answer unopened = this.get(ann, this.otherOrganization.at("ui-access"));
        Answer unknown = this.get(ann, "/api/v0/ui-access?organizationId=" + UUID.randomUUID());
        assertThat(unopened.status()).isEqualTo(403);
        assertThat(unknown.status()).isEqualTo(403);
        assertThat(unopened.json().path("message")).isEqualTo(unknown.json().path("message"));
        assertThat(unopened.json().path("error")).isEqualTo(unknown.json().path("error"));
    }

    /// Given: a UI Allow of everything that counts everywhere, and two people who can open an Organization with a
    /// custom Field, of whom one may list Ticket Fields there.
    /// Expect: only that person learns the key of the Field.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0040")
    @Tag("requirement:AUTHORIZATION-FR-0022")
    @Tag("testcase:ACCESS-TC-0193:nwRkGkXq")
    @DisplayName("names custom fields only to those who may list them")
    void shouldNameFieldsOnlyToThoseWhoMayListThem() {
        // Arrange
        this.create(
            this.organization.administrator(),
            this.organization,
            "ticket-fields",
            Map.of("key", "salary", "labels", Map.of("en", "Salary"), "dataType", "STRING")
        );
        UUID everything = this.statement(this.instance(), applying(ui("see-everything", "allow", "*"), "everywhere"));
        UUID groups = this.statement(this.organization, request("groups", "allow", "GET", "/api/v0/groups"));
        UUID fields = this.statement(this.organization, request("fields", "allow", "GET", "/api/v0/ticket-fields"));
        UUID seesAll = this.instanceRole("sees-all", everything);
        UUID ann = this.person(seesAll);
        UUID bob = this.person(seesAll);
        this.grant(
            this.organization.administrator(),
            this.organization,
            ann,
            this.role(this.organization, "groups-only", groups)
        );
        this.grant(
            this.organization.administrator(),
            this.organization,
            bob,
            this.role(this.organization, "field-reader", fields)
        );

        // Act + Assert
        assertThat(this.allowed(ann, this.organization)).containsExactly(EDIT, PAGE);
        assertThat(this.allowed(bob, this.organization)).containsExactly(EDIT, SALARY, PAGE);
    }

    /// Given: a User who may list people and may not create one.
    /// Expect: a UI Allow of everything, then a UI Deny of everything and one with a failing condition change neither.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0040")
    @Tag("requirement:AUTHORIZATION-AC-0026")
    @Tag("testcase:ACCESS-TC-0180:CzZkfiig")
    @DisplayName("never changes the answer of an operation with a UI statement")
    void shouldNeverChangeAnOperationWithAUiStatement() {
        // Arrange
        UUID list = this.statement(this.instance(), request("list-people", "allow", "GET", "/api/v0/users"));
        UUID role = this.instanceRole("lister", list);
        UUID ann = this.person(role);
        Map<String, Object> allow = ui("ui-allow-all", "allow", "*");
        Map<String, Object> deny = ui("ui-deny-all", "deny", "*");
        Map<String, Object> failing = new LinkedHashMap<>(ui("ui-failing", "deny", "*"));
        failing.put("policy", "return principal.username in rolesOfUsers([\"not-an-id\"]);");

        for (Map<String, Object> rule : List.of(allow, deny, failing)) {
            UUID id = this.statement(this.instance(), rule);
            assertThat(this.setStatements(this.operator, this.instance(), role, list, id).status()).isEqualTo(200);
            List<@Nullable String> before = this.stored();

            // Act
            Answer listed = this.get(ann, "/api/v0/users");
            Answer created = this.call(
                ann,
                "POST",
                "/api/v0/users",
                Map.of("username", unique("made"), "firstName", "A", "lastName", "B")
            );

            // Assert
            assertThat(listed.status()).isEqualTo(200);
            assertThat(created.status()).isEqualTo(403);
            assertThat(this.stored()).isEqualTo(before);
        }
    }

    /// Given: a manager whose Request Allows reach everything and who has no Delegation Allow.
    /// Expect: giving a UI Statement and taking away a UI Deny that hides something from a holder are refused on every
    /// way of giving access, and nothing is stored.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0036")
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @Tag("testcase:ACCESS-TC-0188:zVYBz8Im")
    @DisplayName("needs delegation to give or reveal UI access")
    void shouldNeedDelegationToGiveUiAccess() {
        // Arrange
        UUID everyCall = this.statement(this.instance(), request("every-call", "allow", "*", "/api/v0/.*"));
        UUID manager = this.person(this.instanceRole("manages-without-delegation", everyCall));
        UUID allow = this.statement(this.instance(), ui("see-people", "allow", "people.page"));
        UUID deny = this.statement(this.instance(), ui("hide-people", "deny", "people.page"));
        UUID hidden = this.instanceRole("hidden", allow, deny);
        UUID empty = this.instanceRole("empty");
        this.person(hidden);
        List<@Nullable String> before = this.stored();

        // Act + Assert
        assertThat(
            this.call(manager, "POST", "/api/v0/statements", ui("made", "allow", "people.page")).status()
        ).isEqualTo(403);
        assertThat(this.setStatements(manager, this.instance(), empty, allow).status()).isEqualTo(403);
        assertThat(this.setStatements(manager, this.instance(), hidden, allow).status()).isEqualTo(403);
        assertThat(
            this.call(
                manager,
                "POST",
                "/api/v0/users",
                Map.of("username", unique("made"), "firstName", "A", "lastName", "B", "roleIds", List.of(hidden))
            ).status()
        ).isEqualTo(403);
        assertThat(this.stored()).isEqualTo(before);
    }

    /// Given: an Organization administrator and a person who may only call groups there.
    /// Expect: the administrator is told the parts and families for that Organization, and the other one is refused.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("lists the parts for editors only with ordinary authorization")
    void shouldListPartsForEditors() {
        // Arrange
        UUID groups = this.statement(this.organization, request("groups", "allow", "GET", "/api/v0/groups"));
        UUID ann = this.person();
        this.grant(
            this.organization.administrator(),
            this.organization,
            ann,
            this.role(this.organization, "groups-only", groups)
        );

        // Act
        Answer listed = this.get(this.organization.administrator(), this.organization.at("ui-resources"));

        // Assert
        assertThat(listed.status()).isEqualTo(200);
        assertThat(listed.data().path("manifestVersion").asString()).isEqualTo("parts-1");
        assertThat(ids(listed.data().path("resources"))).containsExactly(EDIT, PAGE);
        assertThat(ids(listed.data().path("families"))).containsExactly("tickets.detail.custom-fields");
        assertThat(this.get(ann, this.organization.at("ui-resources")).status()).isEqualTo(403);
    }

    private Place instance() {
        return this.instance;
    }

    private List<String> allowed(UUID person, Place place) {
        Answer answer = this.get(person, place.at("ui-access"));
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        assertThat(answer.data().path("manifestVersion").asString()).isEqualTo("parts-1");
        return answer
            .data()
            .path("allowed")
            .valueStream()
            .map(item -> Objects.requireNonNull(item.asString()))
            .sorted()
            .toList();
    }

    private UUID statement(Place place, Map<String, ?> statement) {
        UUID by = place.scope().isInstance() ? this.operator : place.administrator();
        return this.create(by, place, "statements", statement);
    }

    private UUID instanceRole(String code, UUID... statementIds) {
        UUID id = this.create(
            this.operator,
            this.instance(),
            "roles",
            Map.of("code", unique(code), "displayName", code)
        );
        if (statementIds.length > 0) {
            assertThat(this.setStatements(this.operator, this.instance(), id, statementIds).status()).isEqualTo(200);
        }
        return id;
    }

    private static Map<String, Object> ui(String code, String effect, String resource) {
        return Map.of(
            "code",
            unique(code),
            "effect",
            effect,
            "scope",
            "ui",
            "target",
            Map.of("ui", Map.of("resource", resource)),
            "policy",
            "return true;"
        );
    }

    private static List<String> ids(JsonNode items) {
        return items
            .valueStream()
            .map(item -> Objects.requireNonNull(item.path("id").asString()))
            .sorted()
            .toList();
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class Parts {

        private static final String MANIFEST = """
        {
          "version": "parts-1",
          "resources": [
            {"id": "people.page", "label": "People page", "context": "instance", "replaces": []},
            {"id": "tickets.detail.actions.edit", "label": "Edit", "context": "organization", "replaces": []},
            {"id": "tickets.page", "label": "Tickets page", "context": "organization", "replaces": []}
          ],
          "families": [
            {"id": "tickets.detail.custom-fields", "label": "Fields", "context": "organization", "replaces": []}
          ]
        }
        """;

        @Bean
        @Primary
        ManifestUiResourceCatalog parts(
            JsonMapper mapper,
            TicketFieldService fields,
            OrganizationService organizations
        ) {
            return new ManifestUiResourceCatalog(
                mapper,
                new ByteArrayResource(MANIFEST.getBytes(StandardCharsets.UTF_8)),
                fields,
                organizations
            );
        }
    }
}
