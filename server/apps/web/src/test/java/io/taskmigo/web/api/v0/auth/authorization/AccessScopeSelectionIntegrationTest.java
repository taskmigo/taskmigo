package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/// Selects access scopes that exist, that do not, and that nobody may tell apart.
@Tag("requirement:AUTHORIZATION-BR-0034")
@Tag("feature/access")
@Tag("feature/organizations")
@Tag("feature/tickets")
class AccessScopeSelectionIntegrationTest extends AccessScopeTestSupport {

    private final RequestMappingHandlerMapping handlers;

    AccessScopeSelectionIntegrationTest(
        ApplicationContext context,
        RequestMappingHandlerMapping requestMappingHandlerMapping
    ) {
        super(context);
        this.handlers = requestMappingHandlerMapping;
    }

    /// Given: an Organization without access for the person, one that does not exist, one that is not set up, a Project
    /// of another Organization, a Project without its Organization, and selections that are malformed, empty, repeated
    /// or contradict themselves.
    /// Expect: the Organization Administrator and the Administrator of the Instance get one and the same refusal for a
    /// read and a change, and nothing is stored.
    @Tag("testcase:ACCESS-TC-0134:eDEOp4Tl")
    @Tag("testcase:ACCESS-TC-0136:Rp5R50Vv")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0021")
    @DisplayName("answers every wrong selection in the same way")
    void shouldGiveOneAnswerWhenSelectionIsRefused() {
        // Arrange
        Map<String, String> role = Map.of("code", "never-stored", "displayName", "Never");
        UUID outsider = this.person();
        List<@Nullable String> before = this.stored();

        for (UUID person : List.of(this.organization.administrator(), this.administrator)) {
            for (String query : this.wrongSelections().toList()) {
                // Act
                Answer read = this.get(person, "/api/v0/roles?" + query);
                Answer changed = this.call(person, "POST", "/api/v0/roles?" + query, role);

                // Assert
                for (Answer answer : List.of(read, changed)) {
                    assertThat(answer.status()).as(query).isEqualTo(403);
                    assertThat(answer.json().path("error").path("code").asString()).as(query).isEqualTo("FORBIDDEN");
                    assertThat(answer.json().path("error"))
                        .as(query)
                        .isEqualTo(this.get(outsider, "/api/v0/roles").json().path("error"));
                }
            }
            String foreign = this.otherOrganization.at("roles");
            assertThat(this.get(person, foreign).json().path("error")).isEqualTo(
                this.get(person, "/api/v0/roles?organizationId=" + UUID.randomUUID())
                    .json()
                    .path("error")
            );
        }
        assertThat(this.stored()).isEqualTo(before);
    }

    /// Given: a System Operator, who may do everything everywhere.
    /// Expect: a wrong selection is refused all the same and never answered from the Instance.
    @Tag("testcase:ACCESS-TC-0135:QDVakunO")
    @Tag("testcase:ACCESS-TC-0136:Rp5R50Vv")
    @Test
    @DisplayName("refuses a wrong selection of a system operator")
    void shouldRefuseWhenOperatorSelectsWhatDoesNotExist() {
        this.wrongSelections().forEach(query ->
            assertThat(this.get(this.operator, "/api/v0/roles?" + query).status())
                .as(query)
                .isEqualTo(403)
        );
        assertThat(
            this.get(this.operator, "/api/v0/roles?organizationId=" + this.organization.id()).status()
        ).isEqualTo(200);
        // The names of parameters are decoded, so another spelling selects as well.
        assertThat(
            this.get(this.operator, "/api/v0/roles?organization%49d=" + this.organization.id()).codes()
        ).containsExactly("organization-administrator");
    }

    /// Given: every operation of the API, and a selection of an Organization that exists.
    /// Expect: those that change or read access rules and grants support it; every other one refuses it, also for a
    /// System Operator.
    @Tag("testcase:ACCESS-TC-0137:UQAmXrHR")
    @Test
    @DisplayName("refuses a selection wherever an operation does not support it")
    void shouldRefuseSelectionWhenOperationSupportsNone() {
        List<String> supporting = List.of(
            "/roles",
            "/roles/{roleId}",
            "/roles/{roleId}/statements",
            "/groups",
            "/groups/{groupId}",
            "/statements",
            "/statements/{statementId}",
            "/grants/users/{userId}"
        );
        List<String> refused = this.handlers
            .getHandlerMethods()
            .keySet()
            .stream()
            .filter(mapping -> mapping.getPathPatternsCondition() != null)
            .flatMap(mapping ->
                mapping
                    .getMethodsCondition()
                    .getMethods()
                    .stream()
                    .flatMap(method ->
                        mapping
                            .getPatternValues()
                            .stream()
                            .map(path -> method.name() + " " + path.replaceFirst("^/api/(\\{version}|v0)", ""))
                    )
            )
            .filter(operation -> !supporting.contains(operation.substring(operation.indexOf(' ') + 1)))
            .filter(operation -> operation.contains(" /"))
            .sorted()
            .toList();
        assertThat(refused)
            .hasSizeGreaterThan(20)
            .anyMatch(operation -> operation.endsWith("/me/settings"));

        for (String operation : refused) {
            String path = operation
                .substring(operation.indexOf(' ') + 1)
                .replaceAll("\\{[^}]+}", UUID.randomUUID().toString());
            Answer answer = this.call(
                this.operator,
                operation.substring(0, operation.indexOf(' ')),
                this.organization.at(path.substring(1)),
                operation.startsWith("GET") ? null : Map.of()
            );
            assertThat(answer.status()).as(operation).isEqualTo(403);
        }
    }

    /// Given: an archived Project.
    /// Expect: its administrator and a System Operator read its rules and change nothing until it is restored.
    @Tag("testcase:ACCESS-TC-0138:4vk3Pgu9")
    @Test
    @DisplayName("lets an archived project only be read")
    void shouldRefuseChangesWhenProjectIsArchived() {
        // Arrange
        UUID role = this.role(this.project, "kept-role");
        UUID person = this.person();
        this.archive("now()");

        for (UUID manager : List.of(this.project.administrator(), this.operator)) {
            // Act + Assert
            assertThat(this.get(manager, this.project.at("roles")).codes()).contains("kept-role");
            assertThat(this.get(manager, this.project.at("grants/users/" + person)).status()).isEqualTo(200);
            assertThat(
                List.of(
                    this.call(
                        manager,
                        "PATCH",
                        this.project.at("roles/" + role),
                        Map.of("displayName", "New")
                    ).status(),
                    this.call(manager, "DELETE", this.project.at("roles/" + role), null).status(),
                    this.grant(manager, this.project, person, role).status()
                )
            ).containsOnly(403);
        }

        this.archive("null");
        assertThat(this.grant(this.project.administrator(), this.project, person, role).status()).isEqualTo(200);
    }

    /// Given: the operation for grants in an Organization or a Project.
    /// Expect: without a selection it is refused, because grants in the Instance change with the person.
    @Test
    @DisplayName("requires a selection where an operation only exists in a scope")
    void shouldRefuseWhenRequiredSelectionIsMissing() {
        assertThat(this.get(this.operator, "/api/v0/grants/users/" + this.person()).status()).isEqualTo(403);
    }

    private void archive(String time) {
        this.jdbc.update("update projects set archived_at = " + time + " where id = ?", this.project.id());
    }

    private Stream<String> wrongSelections() {
        UUID own = this.organization.id();
        UUID ownProject = this.project.id();
        UUID notSetUp = this.storeOrganization("not-set-up-" + UUID.randomUUID());
        return Stream.of(
            "organizationId=" + UUID.randomUUID(),
            "organizationId=" + notSetUp,
            "organizationId=" + own + "&projectId=" + UUID.randomUUID(),
            "organizationId=" + own + "&projectId=" + this.otherProject.id(),
            "projectId=" + ownProject,
            "organizationId=first",
            "organizationId=" + own + "x",
            "organizationId=0-0-0-0-1",
            "organizationId=",
            "organizationId",
            "organizationId=&projectId=",
            "organizationId=" + own + "&projectId=",
            "organizationId=" + own + "&organizationId=" + own,
            "organizationId=" + own + "&organization%49d=" + this.otherOrganization.id(),
            "organizationId=" + own + "&projectId=" + ownProject + "&projectId=" + ownProject,
            "organizationId=" + ownProject
        );
    }
}
