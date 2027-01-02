package io.taskmigo.web.api.v0.auth.ui;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.authorization.provisioning.application.api.ScopeAccessProvisioningService;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import io.taskmigo.web.api.v0.testing.InstalledAccess;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;

/// Reads through the real API what the installed Roles of the product show, with the real parts of the user interface.
@Tag("feature/access")
@Tag("feature/email")
@Tag("feature/organizations")
class ManagedUiAccessIntegrationTest extends AccessScopeTestSupport {

    /// The parts of the Instance whose operations the installed rules refuse an Administrator.
    private static final List<String> KEPT_FOR_OPERATORS = List.of(
        "acl-log.detail.actor",
        "acl-log.detail.input",
        "acl-log.detail.statements",
        "acl-log.page",
        "configuration.actions.change-comment-retention",
        "configuration.detail.comment-retention",
        "email.actions.change",
        "email.actions.remove",
        "email.actions.test",
        "email.page",
        "people.detail.effective-statements",
        "statement-playground.actions.create",
        "statement-playground.page"
    );

    /// An operation that each page needs, so that no page is shown whose content the API refuses.
    private static final Map<String, String> OPERATIONS = Map.ofEntries(
        Map.entry("access-rules.page", "statements"),
        Map.entry("audit-history.page", "audit/user/logs"),
        Map.entry("configuration.page", "configuration"),
        Map.entry("email.page", "email/configuration"),
        Map.entry("groups.page", "groups"),
        Map.entry("organization-directory.page", "organization-directory/people"),
        Map.entry("organization-groups.page", "groups"),
        Map.entry("organization-people.page", "grants/users"),
        Map.entry("organization-roles.page", "roles"),
        Map.entry("organization-rules.page", "statements"),
        Map.entry("organizations.page", "organizations"),
        Map.entry("people.page", "users"),
        Map.entry("project-members.page", "project-members"),
        Map.entry("projects.page", "projects"),
        Map.entry("roles.page", "roles"),
        Map.entry("ticket-fields.page", "ticket-fields"),
        Map.entry("ticket-types.page", "ticket-types"),
        Map.entry("tickets.page", "tickets")
    );

    private final AuthorizationProvisioningService authorization;
    private final GroupProvisioningService groups;
    private final ScopeAccessProvisioningService scopeAccess;

    ManagedUiAccessIntegrationTest(ApplicationContext context) {
        super(context);
        this.authorization = context.getBean(AuthorizationProvisioningService.class);
        this.groups = context.getBean(GroupProvisioningService.class);
        this.scopeAccess = context.getBean(ScopeAccessProvisioningService.class);
    }

    /// Given: somebody with only the installed System Operator Role.
    /// Expect: every part of the Instance, of an Organization and of a Project.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0023")
    @Tag("testcase:ACCESS-TC-0215:W-L6q7a4")
    @DisplayName("shows a System Operator every part everywhere")
    void shouldShowSystemOperatorEveryPart() {
        assertThat(this.parts(this.instance)).isNotEmpty();
        assertThat(this.parts(this.organization)).isNotEmpty();
        // No part is declared for a Project yet, so its list is empty until one is.
        for (Place place : List.of(this.instance, this.organization, this.project)) {
            assertThat(this.allowed(this.operator, place))
                .as(place.query())
                .containsExactlyElementsOf(this.parts(place));
        }
    }

    /// Given: somebody with only the installed Administrator Role, and the administrators of an Organization and of a
    /// Project.
    /// Expect: every part of their access scope but those whose operations their rules always refuse, and every page
    /// that they see has an operation that answers them.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0023")
    @Tag("testcase:ACCESS-TC-0216:FpwCLgJm")
    @DisplayName("shows administrators every part that their rules let them use")
    void shouldShowAdministratorsWhatTheyCanUse() {
        // Act
        List<String> ofInstance = this.allowed(this.administrator, this.instance);

        // Assert
        assertThat(ofInstance).containsExactlyElementsOf(
            this.parts(this.instance)
                .stream()
                .filter(part -> !KEPT_FOR_OPERATORS.contains(part))
                .toList()
        );
        this.assertThatPagesAnswer(this.administrator, this.instance, ofInstance);
        assertThat(
            Stream.of(
                "acl-logs",
                "statement-playground/operations",
                "configuration/comment-retention",
                "email/configuration"
            ).map(path -> this.get(this.administrator, this.instance.at(path)).status())
        ).containsOnly(403);

        for (Place place : List.of(this.organization, this.project)) {
            List<String> allowed = this.allowed(place.administrator(), place);
            assertThat(allowed).as(place.query()).containsExactlyElementsOf(this.parts(place));
        }
        this.assertThatPagesAnswer(
            this.organization.administrator(),
            this.organization,
            this.allowed(this.organization.administrator(), this.organization)
        );
        this.assertThatPagesAnswer(
            this.project.administrator(),
            this.project,
            this.allowed(this.project.administrator(), this.project)
        );
    }

    /// Given: somebody with no Role but Basic User, which everybody has.
    /// Expect: no page, so no way into Instance administration (#787), while the list of Groups still answers them,
    /// because Add person shows the Global Group.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0023")
    @Tag("testcase:ACCESS-TC-0217:GlEZQsEy")
    @DisplayName("shows a Basic User no page and keeps the list of Groups readable")
    void shouldShowBasicUserNoPage() {
        // Arrange
        UUID person = this.person(this.installed.role("basic-user"));

        // Act + Assert
        assertThat(this.allowed(person, this.instance)).isEmpty();
        assertThat(
            OPERATIONS.values()
                .stream()
                .distinct()
                .filter(path -> this.get(person, this.instance.at(path)).status() == 200)
        ).containsExactly("groups");
    }

    /// Given: a new Role of a manager that lets people call an operation, and no UI Statement.
    /// Expect: nothing is shown until a UI Statement allows it.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0023")
    @Tag("testcase:ACCESS-TC-0218:Dt1wSs3U")
    @DisplayName("shows nothing for a new Role until it has UI Allows")
    void shouldShowNothingForNewRole() {
        // Arrange
        UUID by = this.organization.administrator();
        UUID calls = this.create(
            by,
            this.organization,
            "statements",
            request("call-work", "allow", "GET", "/api/v0/tickets")
        );
        UUID role = this.role(this.organization, "caller", calls);
        UUID person = this.person();
        this.grant(by, this.organization, person, role);

        // Act + Assert
        assertThat(this.allowed(person, this.organization)).isEmpty();
        UUID shows = this.create(by, this.organization, "statements", ui("show-tickets", "tickets.page"));
        this.setStatements(by, this.organization, role, calls, shows);
        assertThat(this.allowed(person, this.organization)).containsExactly("tickets.page");
    }

    /// Given: an installed UI Statement that was changed and a UI Statement of a manager.
    /// Expect: running the migration again restores the installed one and leaves the other alone, and the
    /// administrators of a new Organization saw its pages before that.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0023")
    @Tag("requirement:AUTHORIZATION-FR-0019")
    @Tag("testcase:ACCESS-TC-0219:bhvNOIIN")
    @DisplayName("restores the installed UI Statements and keeps those of managers")
    void shouldRestoreInstalledStatements() {
        // Arrange
        Place added = this.organization("third");
        assertThat(this.allowed(added.administrator(), added))
            .isNotEmpty()
            .containsExactlyElementsOf(this.parts(added));
        UUID own = this.create(added.administrator(), added, "statements", ui("show-tickets", "tickets.page"));
        this.jdbc.update("update statements set ui_resource = 'nothing.*' where scope = 'UI' and id <> ?", own);
        assertThat(this.allowed(added.administrator(), added)).isEmpty();
        assertThat(this.allowed(this.operator, this.instance)).isEmpty();

        // Act
        AuditContexts.run(CONTEXT, () -> {
            InstalledAccess.install(this.authorization, this.groups);
            this.scopeAccess.restoreAll();
        });

        // Assert
        assertThat(this.allowed(added.administrator(), added)).containsExactlyElementsOf(this.parts(added));
        assertThat(this.allowed(this.operator, this.instance)).containsExactlyElementsOf(this.parts(this.instance));
        assertThat(
            this.jdbc.queryForObject("select ui_resource from statements where id = ?", String.class, own)
        ).isEqualTo("tickets.page");
    }

    private void assertThatPagesAnswer(UUID person, Place place, List<String> allowed) {
        for (String page : allowed
            .stream()
            .filter(part -> part.endsWith(".page"))
            .toList()) {
            String path = Objects.requireNonNull(OPERATIONS.get(page), page);
            assertThat(this.get(person, place.at(path)).status())
                .as(page)
                .isEqualTo(200);
        }
    }

    private List<String> allowed(UUID person, Place place) {
        Answer answer = this.get(person, place.at("ui-access"));
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        return answer
            .data()
            .path("allowed")
            .valueStream()
            .map(item -> Objects.requireNonNull(item.asString()))
            .sorted()
            .toList();
    }

    /// Returns every declared part of the access scope.
    private List<String> parts(Place place) {
        return this.get(this.operator, place.at("ui-resources"))
            .data()
            .path("resources")
            .valueStream()
            .map(item -> Objects.requireNonNull(item.path("id").asString()))
            .sorted()
            .toList();
    }

    private static Map<String, Object> ui(String code, String resource) {
        return Map.of(
            "code",
            code,
            "effect",
            "allow",
            "scope",
            "ui",
            "target",
            Map.of("ui", Map.of("resource", resource)),
            "policy",
            "return true;"
        );
    }
}
