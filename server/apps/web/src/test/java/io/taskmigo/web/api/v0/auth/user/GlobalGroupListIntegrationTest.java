package io.taskmigo.web.api.v0.auth.user;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;

/// Proves through the real API what the installed Basic User Role shows of the Groups.
@Tag("feature/access")
@Tag("feature/organizations")
@Tag("feature/people")
@Tag("feature/search")
class GlobalGroupListIntegrationTest extends AccessScopeTestSupport {

    private static final String ALL = "?page=1&pageSize=100";

    GlobalGroupListIntegrationTest(ApplicationContext context) {
        super(context);
    }

    /// Verifies that the installed access lists the Global Group and no other, however the list is asked.
    @Test
    @Tag("testcase:PEOPLE-TC-0078:z75075oB")
    @Tag("requirement:USER-BR-0005")
    @Tag("requirement:AUTHORIZATION-BR-0004")
    @DisplayName("Should list only the Global Group when the User has only the installed access")
    void shouldListOnlyGlobalWhenUserHasInstalledAccess() {
        // Arrange
        this.group(this.instance, unique("aaa"));
        UUID person = this.person();

        // Act
        Answer all = this.get(person, "/api/v0/groups" + ALL);
        Answer others = this.get(person, "/api/v0/groups" + ALL + "&filterBy=object.code+!%3D+%22global%22");
        Answer second = this.get(person, "/api/v0/groups?page=2&pageSize=1&sortBy=code");

        // Assert
        assertThat(all.status()).isEqualTo(200);
        assertThat(all.codes()).containsExactly("global");
        assertThat(all.json().path("meta").path("pagination").path("offset").path("totalItems").asInt()).isOne();
        assertThat(others.codes()).isEmpty();
        assertThat(second.codes()).isEmpty();
    }

    /// Verifies that listing the Global Group does not open, change or delete any Group.
    @Test
    @Tag("testcase:PEOPLE-TC-0079:AcWryxZ8")
    @Tag("requirement:USER-BR-0005")
    @Tag("requirement:AUTHORIZATION-FR-0009")
    @DisplayName("Should refuse direct requests for a Group when the User has only the installed access")
    void shouldRefuseDirectGroupRequestsWhenUserHasInstalledAccess() {
        // Arrange
        UUID other = this.group(this.instance, unique("team"));
        UUID person = this.person();
        List<UUID> groups = List.of(this.installed.group("global"), other);
        var before = this.stored();

        // Act
        List<Integer> statuses = groups
            .stream()
            .flatMap(id ->
                List.of("GET", "PATCH", "DELETE")
                    .stream()
                    .map(method -> this.call(person, method, "/api/v0/groups/" + id, null).status())
            )
            .toList();

        // Assert
        assertThat(statuses).hasSize(6).containsOnly(403);
        assertThat(this.stored()).isEqualTo(before);
    }

    /// Verifies that somebody who may only register people gets Global for Add person and its picker.
    @Test
    @Tag("testcase:PEOPLE-TC-0080:nDbJAs1J")
    @Tag("requirement:USER-BR-0005")
    @Tag("requirement:USER-UI-0001")
    @DisplayName("Should answer both Group lookups of Add person when the manager has no Group grant")
    void shouldAnswerAddPersonLookupsWhenManagerHasNoGroupGrant() {
        // Arrange
        UUID register = this.create(
            this.instance.administrator(),
            this.instance,
            "statements",
            request(unique("register"), "allow", "POST", "/api/v0/users")
        );
        UUID manager = this.person(this.role(this.instance, unique("registrar"), register));

        // Act
        Answer mandatory = this.get(manager, "/api/v0/groups" + ALL + "&filterBy=object.managed+%3D%3D+true");
        Answer picker = this.get(manager, "/api/v0/groups?page=1&pageSize=10");

        // Assert
        assertThat(mandatory.codes()).containsExactly("global");
        assertThat(mandatory.data().path(0).path("mandatory").asBoolean()).isTrue();
        assertThat(picker.codes()).containsExactly("global");
    }

    /// Verifies that a wider grant adds its Groups to the Global Group and nothing else.
    @Test
    @Tag("testcase:PEOPLE-TC-0081:V706-wom")
    @Tag("requirement:USER-BR-0005")
    @Tag("requirement:AUTHORIZATION-BR-0004")
    @DisplayName("Should list the granted Groups and Global when a Role shows certain Groups")
    void shouldListGrantedGroupsAndGlobalWhenRoleShowsThem() {
        // Arrange
        String seen = unique("seen");
        this.group(this.instance, seen);
        this.group(this.instance, unique("unseen"));
        UUID view = this.create(
            this.instance.administrator(),
            this.instance,
            "statements",
            object(unique("view"), "allow", "GET", "/api/v0/groups", "object.code == \"" + seen + "\"")
        );
        UUID person = this.person(this.role(this.instance, unique("viewer"), view));

        // Act
        Answer list = this.get(person, "/api/v0/groups" + ALL);

        // Assert
        assertThat(list.codes()).containsExactlyInAnyOrder("global", seen);
    }

    /// Verifies that the Group list of an Organization or a Project stays refused without a grant there.
    @Test
    @Tag("testcase:PEOPLE-TC-0082:1FSvcolg")
    @Tag("requirement:USER-BR-0005")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @DisplayName("Should refuse the Group list of another access scope when the User has no grant there")
    void shouldRefuseScopedGroupListWhenUserHasNoGrant() {
        // Arrange
        UUID person = this.person();

        // Act
        int inOrganization = this.get(person, this.organization.at("groups")).status();
        int inProject = this.get(person, this.project.at("groups")).status();

        // Assert
        assertThat(inOrganization).isEqualTo(403);
        assertThat(inProject).isEqualTo(403);
    }

    /// Verifies that a matching Deny still hides the Global Group from the list.
    @Test
    @Tag("testcase:PEOPLE-TC-0083:G3ld4obf")
    @Tag("requirement:USER-BR-0005")
    @DisplayName("Should hide the Global Group when a Role denies it")
    void shouldHideGlobalWhenRoleDeniesIt() {
        // Arrange
        UUID hide = this.create(
            this.instance.administrator(),
            this.instance,
            "statements",
            object(unique("hide"), "deny", "GET", "/api/v0/groups", "object.code == \"global\"")
        );
        UUID person = this.person(this.role(this.instance, unique("restricted"), hide));

        // Act
        Answer list = this.get(person, "/api/v0/groups" + ALL);

        // Assert
        assertThat(list.status()).isEqualTo(200);
        assertThat(list.codes()).isEmpty();
    }
}
