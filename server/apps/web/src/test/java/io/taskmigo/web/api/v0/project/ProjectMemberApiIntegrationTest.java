package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.delegation.AccessDelegationException;
import io.taskmigo.authorization.delegation.application.api.AccessChangeGuard;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/// Records the members of a Project through the API, apart from access and from the people of its Organization.
@Tag("feature/access")
@Tag("feature/organizations")
@Tag("feature/people")
class ProjectMemberApiIntegrationTest extends AccessScopeTestSupport {

    private static final LocalDate TODAY = LocalDate.now(ZoneOffset.UTC);

    private final AccessChangeGuard guard;
    private final WorkOwnershipService ownership;
    private final TransactionTemplate transactions;

    ProjectMemberApiIntegrationTest(ApplicationContext context) {
        super(context);
        this.guard = context.getBean(AccessChangeGuard.class);
        this.ownership = context.getBean(WorkOwnershipService.class);
        this.transactions = new TransactionTemplate(context.getBean(PlatformTransactionManager.class));
    }

    @Test
    @Tag("requirement:USER-BR-0006")
    @Tag("requirement:WORKSPACE-BR-0002")
    @DisplayName("records a membership that gives no access and does not show among the people of the Organization")
    void shouldKeepProjectMembershipApart() {
        UUID person = this.person();
        UUID admin = this.project.administrator();

        Answer found = this.get(
            admin,
            this.project.at("project-members-lookup") + "&username=" + this.username(person)
        );
        Answer added = this.add(admin, person, TODAY, null);
        Answer members = this.get(admin, this.project.at("project-members"));
        Answer people = this.get(this.operator, this.organization.at("organization-people") + "&pageSize=100");

        assertThat(found.data().path("userId").asString()).as(found.json().toString()).isEqualTo(person.toString());
        assertThat(added.status()).as(added.json().toString()).isEqualTo(200);
        assertThat(members.status()).as(members.json().toString()).isEqualTo(200);
        assertThat(userIds(members)).containsExactly(person.toString());
        assertThat(members.data().get(0).path("membership").asString()).isEqualTo("CURRENT");
        assertThat(userIds(people)).doesNotContain(person.toString());
        assertThat(this.get(person, this.project.at("project-members")).status()).isEqualTo(403);
    }

    @Test
    @Tag("requirement:USER-BR-0007")
    @DisplayName("keeps the rules of dated records for a Project")
    void shouldKeepRecordRules() {
        UUID person = this.person();
        UUID admin = this.project.administrator();
        Answer current = this.add(admin, person, TODAY, null);
        UUID currentId = current.id();

        Answer overlapping = this.add(admin, person, TODAY.plusDays(1), null);
        Answer backwards = this.add(admin, this.person(), TODAY, TODAY.minusDays(1));
        Answer removedStarted = this.call(admin, "DELETE", this.record(person, currentId), null);
        Answer stale = this.call(
            admin,
            "PATCH",
            this.record(person, currentId),
            Map.of("startDate", TODAY.toString(), "endDate", TODAY.toString(), "version", 7)
        );
        Answer ended = this.call(
            admin,
            "PATCH",
            this.record(person, currentId),
            Map.of("startDate", TODAY.toString(), "endDate", TODAY.toString(), "version", 0)
        );
        Answer upcoming = this.add(admin, person, TODAY.plusDays(5), null);
        Answer removed = this.call(admin, "DELETE", this.record(person, upcoming.id()), null);

        assertThat(overlapping.status()).isEqualTo(409);
        assertThat(backwards.status()).isEqualTo(400);
        assertThat(removedStarted.status()).isEqualTo(409);
        assertThat(stale.status()).isEqualTo(409);
        assertThat(ended.status()).as(ended.json().toString()).isEqualTo(200);
        assertThat(removed.status()).as(removed.json().toString()).isEqualTo(200);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("changes no membership of an archived Project")
    void shouldRefuseChangesWhileArchived() {
        UUID person = this.person();
        UUID admin = this.project.administrator();
        assertThat(this.add(admin, person, TODAY, null).status()).isEqualTo(200);
        this.jdbc.update("update projects set archived_at = now() where id = ?", this.project.id());

        Answer added = this.add(admin, this.person(), TODAY, null);
        Answer listed = this.get(admin, this.project.at("project-members"));

        assertThat(added.status()).isEqualTo(403);
        assertThat(userIds(listed)).containsExactly(person.toString());
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0001")
    @DisplayName("keeps members of one Project out of its sibling and of the Organization route")
    void shouldKeepMembersInTheirProject() {
        UUID person = this.person();
        Place sibling = this.project(this.organization, "two");
        assertThat(this.add(this.project.administrator(), person, TODAY, null).status()).isEqualTo(200);

        Answer elsewhere = this.get(sibling.administrator(), sibling.at("project-members"));
        Answer organizationOnly = this.get(this.operator, this.organization.at("project-members"));
        Answer organizationRoute = this.get(this.operator, this.project.at("organization-people"));

        assertThat(userIds(elsewhere)).isEmpty();
        assertThat(organizationOnly.status()).isEqualTo(403);
        assertThat(organizationRoute.status()).isEqualTo(403);
    }

    @Test
    @Tag("requirement:USER-FR-0011")
    @DisplayName("opens a person without a record for somebody who may list People, and for nobody else")
    void shouldOpenPersonForSomebodyWhoMayListPeople() {
        UUID person = this.person();
        UUID by = this.project.administrator();
        String path = "/api/v0/project-members/[^/]+";
        UUID calls = this.create(by, this.project, "statements", request("see-member", "allow", "GET", path));
        UUID sees = this.create(
            by,
            this.project,
            "statements",
            object("see-member-object", "allow", "GET", path, "true")
        );
        UUID role = this.role(this.project, "viewer", calls, sees);
        UUID lister = this.person(this.installed.role("administrator"));
        UUID viewer = this.person();
        assertThat(this.grant(by, this.project, lister, role).status()).isEqualTo(200);
        assertThat(this.grant(by, this.project, viewer, role).status()).isEqualTo(200);

        Answer opened = this.get(lister, this.project.at("project-members/" + person));
        Answer unknown = this.get(viewer, this.project.at("project-members/" + person));

        assertThat(opened.status()).as(opened.json().toString()).isEqualTo(200);
        assertThat(unknown.status()).isEqualTo(404);
    }

    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("checks again inside the transaction of a change that the Project is not archived")
    void shouldRefuseChangeAcceptedBeforeArchiving() {
        this.jdbc.update("update projects set archived_at = now() where id = ?", this.project.id());
        var scope = this.project.scope();

        // The request filter has already passed in this situation, so only these checks are left.
        assertThatThrownBy(() ->
            this.transactions.executeWithoutResult(_ -> this.guard.requireChangeable(scope))
        ).isInstanceOf(AccessDelegationException.class);
        assertThatThrownBy(() ->
            this.transactions.executeWithoutResult(_ ->
                this.ownership.requireProjectChangeable(this.organization.id(), this.project.id())
            )
        ).isInstanceOf(OrganizationException.class);
    }

    @Test
    @Tag("requirement:USER-RETENTION-FR-0006")
    @DisplayName("ends the Project memberships of a deleted person")
    void shouldEndMembershipsOfDeletedPerson() {
        UUID person = this.person();
        UUID admin = this.project.administrator();
        assertThat(this.add(admin, person, TODAY.minusDays(3), null).status()).isEqualTo(200);

        assertThat(this.call(this.operator, "DELETE", "/api/v0/users/" + person, null).status()).isEqualTo(200);

        assertThat(
            this.jdbc.queryForObject(
                "select end_date from organization_affiliations where user_id = ? and project_id = ?",
                LocalDate.class,
                person,
                this.project.id()
            )
        ).isEqualTo(TODAY);
    }

    private Answer add(UUID by, UUID person, LocalDate start, @Nullable LocalDate end) {
        Map<String, Object> body =
            end == null
                ? Map.of("startDate", start.toString())
                : Map.of("startDate", start.toString(), "endDate", end.toString());
        return this.call(by, "POST", this.project.at("project-members/" + person + "/memberships"), body);
    }

    private String record(UUID person, UUID membership) {
        return this.project.at("project-members/" + person + "/memberships/" + membership);
    }

    private static List<String> userIds(Answer answer) {
        return answer
            .data()
            .valueStream()
            .map(item -> item.path("userId").asString())
            .toList();
    }
}
