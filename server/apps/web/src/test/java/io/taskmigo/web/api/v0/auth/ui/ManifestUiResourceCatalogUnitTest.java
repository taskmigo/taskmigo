package io.taskmigo.web.api.v0.auth.ui;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.ui.UiContext;
import io.taskmigo.authorization.ui.UiResource;
import io.taskmigo.authorization.ui.UiResourcePattern;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.ticket.field.application.api.RegisteredTicketField;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldStatus;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.json.JsonMapper;

@Tag("feature/access")
class ManifestUiResourceCatalogUnitTest {

    private static final UUID ACME = UUID.fromString("0198b1c2-0000-7000-8000-000000000001");
    private static final UUID GLOBEX = UUID.fromString("0198b1c2-0000-7000-8000-000000000002");
    private static final UUID PAYMENTS = UUID.fromString("0198b1c2-0000-7000-8000-000000000003");

    private static final String MANIFEST = """
    {
      "version": "abc",
      "resources": [
        {"id": "people.page", "label": "People page", "context": "instance", "replaces": []},
        {"id": "projects.page", "label": "Projects page", "context": "organization", "replaces": []},
        {"id": "project-members.page", "label": "Project members page", "context": "project", "replaces": []},
        {"id": "tickets.page", "label": "Tickets page", "context": "work", "replaces": []}
      ],
      "families": [
        {
          "id": "tickets.create.custom-fields",
          "label": "Fields of a new Ticket",
          "context": "work",
          "replaces": ["tickets.new.custom-fields"]
        }
      ]
    }
    """;

    private final ManifestUiResourceCatalog catalog = catalog();

    /**
     * Verifies that each Organization and Project gets one part for each of its own custom Fields.
     *
     * Given: a family of Fields, two Organizations, one of which also has an archived Field, and a Project.
     * Expect: each owner has its fixed parts, those of work and one member for each of its Fields, archived ones
     * included.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0022")
    @DisplayName("lists a part for every custom Field of the Organization or Project")
    void shouldListFamilyMembersOfOneOrganization() {
        // Act
        List<UiResource> resources = this.catalog.resources(AccessScope.organization(ACME));

        // Assert
        assertThat(resources)
            .extracting(UiResource::id)
            .containsExactly(
                "projects.page",
                "tickets.page",
                "tickets.create.custom-fields.old_Note",
                "tickets.create.custom-fields.salary"
            );
        assertThat(resources.get(3)).isEqualTo(
            new UiResource(
                "tickets.create.custom-fields.salary",
                "Fields of a new Ticket: salary",
                UiContext.WORK,
                List.of("tickets.new.custom-fields.salary")
            )
        );
        assertThat(this.catalog.resources(AccessScope.INSTANCE))
            .extracting(UiResource::id)
            .containsExactly("people.page");
        assertThat(this.catalog.resources(AccessScope.project(PAYMENTS)))
            .extracting(UiResource::id)
            .containsExactly("project-members.page", "tickets.page", "tickets.create.custom-fields.budget");
    }

    /**
     * Verifies that a target is accepted only when it can name a part where the Statement applies.
     *
     * Given: fixed parts and a family whose members are the Fields of each Organization.
     * Expect: a Field key counts only where that Field is registered; a whole-name wildcard counts without any Field.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("matches targets against fixed parts and the Fields where the Statement applies")
    void shouldMatchTargetsWhereTheStatementApplies() {
        // Act + Assert
        Applicability acme = Applicability.exact(AccessScope.organization(ACME));
        Applicability globex = Applicability.exact(AccessScope.organization(GLOBEX));
        assertThat(this.matches("tickets.*", acme)).isTrue();
        assertThat(this.matches("tickets.nothing", Applicability.ALL)).isFalse();
        assertThat(this.matches("tickets.create.custom-fields", Applicability.ALL)).isFalse();
        assertThat(this.matches("tickets.*.custom-fields.*", globex)).isTrue();
        assertThat(this.matches("tickets.create.custom-fields.salary", acme)).isTrue();
        assertThat(this.matches("tickets.create.custom-fields.salary", globex)).isFalse();
        assertThat(this.matches("tickets.create.custom-fields.salary", Applicability.ALL)).isTrue();
        assertThat(
            this.matches("tickets.create.custom-fields.code", Applicability.everyOf(AccessScope.Type.ORGANIZATION))
        ).isTrue();
        assertThat(
            this.matches("tickets.create.custom-fields.code", Applicability.everyOf(AccessScope.Type.PROJECT))
        ).isFalse();
        assertThat(
            this.matches("tickets.create.custom-fields.budget", Applicability.everyOf(AccessScope.Type.PROJECT))
        ).isTrue();
        assertThat(
            this.matches("tickets.create.custom-fields.budget", Applicability.exact(AccessScope.project(PAYMENTS)))
        ).isTrue();
        assertThat(this.matches("tickets.create.custom-fields.budget", acme)).isFalse();
        assertThat(
            this.matches("tickets.create.custom-fields.code", Applicability.exact(AccessScope.INSTANCE))
        ).isFalse();
    }

    /**
     * Verifies that a target is matched only against screens where its Statement is decided.
     *
     * Given: parts of the Instance, of an Organization, of a Project and of work, and a family of Fields.
     * Expect: each scope matches only its own parts, and those of work count in Organizations and in Projects.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("matches no part on a screen where the Statement is never decided")
    void shouldNotMatchPartsOfOtherScreens() {
        // Act + Assert
        Applicability instance = Applicability.exact(AccessScope.INSTANCE);
        Applicability acme = Applicability.exact(AccessScope.organization(ACME));
        Applicability organizations = Applicability.everyOf(AccessScope.Type.ORGANIZATION);
        assertThat(this.matches("tickets.page", instance)).isFalse();
        assertThat(this.matches("tickets.*.custom-fields.*", instance)).isFalse();
        assertThat(this.matches("people.page", acme)).isFalse();
        assertThat(this.matches("people.page", organizations)).isFalse();
        assertThat(this.matches("people.page", instance)).isTrue();
        assertThat(this.matches("tickets.page", organizations)).isTrue();
        assertThat(this.matches("*", instance)).isTrue();
        assertThat(this.matches("*", acme)).isTrue();
        assertThat(this.matches("people.page", Applicability.ALL)).isTrue();
        assertThat(this.matches("tickets.page", Applicability.ALL)).isTrue();
        assertThat(this.matches("tickets.page", Applicability.everyOf(AccessScope.Type.PROJECT))).isTrue();
        Applicability payments = Applicability.exact(AccessScope.project(PAYMENTS));
        assertThat(this.matches("tickets.page", payments)).isTrue();
        assertThat(this.matches("people.page", payments)).isFalse();
        assertThat(this.matches("projects.page", payments)).isFalse();
        assertThat(this.matches("project-members.page", payments)).isTrue();
        assertThat(this.matches("project-members.page", organizations)).isFalse();
    }

    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("lists the earlier names of renamed parts and families")
    void shouldListEarlierNames() {
        // Act + Assert
        assertThat(this.catalog.earlierNames()).isEqualTo(
            Map.of("tickets.create.custom-fields.*", List.of("tickets.new.custom-fields.*"))
        );
    }

    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("reads the manifest that is built into the application")
    void shouldReadTheCommittedManifest() {
        // Arrange
        ManifestUiResourceCatalog committed = new ManifestUiResourceCatalog(
            JsonMapper.builder().build(),
            new ClassPathResource("ui/ui-resources.json"),
            mock(TicketFieldService.class),
            mock(ProjectService.class)
        );

        // Act + Assert
        assertThat(committed.version()).matches("[0-9a-f]{64}");
        assertThat(committed.resources(AccessScope.INSTANCE)).extracting(UiResource::id).contains("people.page");
    }

    private boolean matches(String pattern, Applicability applicability) {
        return this.catalog.matchesAny(UiResourcePattern.parse(pattern), applicability);
    }

    private static ManifestUiResourceCatalog catalog() {
        TicketFieldService fields = mock(TicketFieldService.class);
        when(fields.list(OwnershipContext.organization(ACME))).thenReturn(registered("old_Note", "salary"));
        when(fields.list(OwnershipContext.organization(GLOBEX))).thenReturn(registered("code"));
        when(fields.organizationKeys()).thenReturn(Set.of("old_Note", "salary", "code"));
        when(fields.projectKeys()).thenReturn(Set.of("budget"));
        when(fields.list(OwnershipContext.project(ACME, PAYMENTS))).thenReturn(registered("budget"));
        ProjectInfo payments = new ProjectInfo(PAYMENTS, ACME, "payments", "Payments", Instant.EPOCH, null);
        ProjectService projects = mock(ProjectService.class);
        when(projects.listAmong(List.of(PAYMENTS))).thenReturn(List.of(payments));
        return new ManifestUiResourceCatalog(
            JsonMapper.builder().build(),
            new ByteArrayResource(MANIFEST.getBytes(StandardCharsets.UTF_8)),
            fields,
            projects
        );
    }

    private static List<RegisteredTicketField> registered(String... keys) {
        return Arrays.stream(keys)
            .map(key ->
                new RegisteredTicketField(
                    UUID.randomUUID(),
                    key,
                    Map.of("en", key),
                    TicketFieldType.STRING,
                    key.startsWith("old") ? TicketFieldStatus.ARCHIVED : TicketFieldStatus.ACTIVE,
                    List.of(),
                    false,
                    true,
                    List.of()
                )
            )
            .toList();
    }
}
