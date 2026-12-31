package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.organization.application.api.OrganizationManagementService;
import io.taskmigo.organization.application.api.ProjectManagementService;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.context.ApplicationContext;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/// Shares a Project of the first Organization with others through the real API.
abstract class ProjectSharingApiTestSupport extends ProjectWorkApiTestSupport {

    /// A Project of the first Organization under a key that no other Project has.
    protected Place shared;

    private final ApplicationContext context;

    ProjectSharingApiTestSupport(ApplicationContext context) {
        super(context);
        this.context = context;
    }

    @BeforeEach
    void prepareShared() {
        this.shared = this.project(this.organization, "shared");
    }

    /// Archives an Organization as a change that the caller's transaction has not stored yet.
    protected final void archiveInTransaction(Place place) {
        OrganizationManagementService management = this.context.getBean(OrganizationManagementService.class);
        AuditContexts.run(CONTEXT, () -> management.archive(place.id()));
    }

    /// Archives the shared Project as a change that the caller's transaction has not stored yet.
    protected final void archiveProjectInTransaction() {
        ProjectManagementService management = this.context.getBean(ProjectManagementService.class);
        AuditContexts.run(CONTEXT, () -> management.archive(this.organization.id(), this.shared.id()));
    }

    /// Sends a request while a change is made and not yet stored, and answers once both are done. The request has to
    /// wait for the change.
    protected final Answer whileOpen(Runnable change, Supplier<Answer> request) throws Exception {
        var transactions = new TransactionTemplate(this.context.getBean(PlatformTransactionManager.class));
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            Future<Answer> waiting = Objects.requireNonNull(
                transactions.execute(_ -> {
                    change.run();
                    Future<Answer> sent = executor.submit(request::get);
                    assertThatThrownBy(() -> sent.get(1, TimeUnit.SECONDS)).isInstanceOf(TimeoutException.class);
                    return sent;
                })
            );
            return waiting.get(30, TimeUnit.SECONDS);
        }
    }

    /// Returns the address of the shared Project under another Organization.
    protected final Place under(Place other) {
        return new Place(
            this.shared.scope(),
            other.query() + "&projectId=" + this.shared.id(),
            this.shared.administrator()
        );
    }

    protected final Work moved(Work work, Place place) {
        return new Work(
            place,
            work.field(),
            work.type(),
            work.template(),
            work.ticket(),
            work.discussion(),
            work.comment(),
            work.deletedComment()
        );
    }

    protected final Answer invite(UUID by, Place owner, String key, String role) {
        return this.call(
            by,
            "POST",
            owner.at("projects/" + this.shared.id() + "/invitations"),
            Map.of("organizationKey", key, "role", role)
        );
    }

    /// Invites an Organization to the shared Project as the administrator of the first one.
    protected final void invite(Place invited, String role) {
        Answer answer = this.invite(this.organization.administrator(), this.organization, this.key(invited), role);
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
    }

    protected final UUID invitation(Place invited, String role) {
        this.invite(invited, role);
        return this.firstInvitation(invited);
    }

    protected final UUID firstInvitation(Place invited) {
        return this.invitationTo(invited, this.shared);
    }

    protected final UUID invitationTo(Place invited, Place to) {
        Answer answer = this.get(invited.administrator(), invited.at("project-invitations"));
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        return answer
            .data()
            .valueStream()
            .filter(item -> item.path("project").path("id").asString().equals(to.id().toString()))
            .map(item -> UUID.fromString(item.path("id").asString()))
            .findFirst()
            .orElseThrow();
    }

    protected final Answer answer(Place invited, UUID invitation, String answer) {
        return this.call(
            invited.administrator(),
            "POST",
            invited.at("project-invitations/" + invitation + "/" + answer),
            null
        );
    }

    protected final void join(Place invited, String role) {
        Answer accepted = this.answer(invited, this.invitation(invited, role), "accept");
        assertThat(accepted.status()).as(accepted.json().toString()).isEqualTo(200);
    }

    protected final Answer end(UUID by, Place acting, UUID ended) {
        return this.call(by, "DELETE", acting.at("projects/" + this.shared.id() + "/organizations/" + ended), null);
    }

    protected final Answer giveUp(UUID by, Place acting, String how) {
        return how.equals("leave")
            ? this.end(by, acting, acting.id())
            : this.call(by, "POST", acting.at("projects/" + this.shared.id() + "/contributor"), null);
    }

    protected final Answer rename(UUID by, Place acting, String name) {
        return this.call(by, "PATCH", acting.at("projects/" + this.shared.id()), Map.of("name", name));
    }

    protected final void archiveOrganization(Place place) {
        assertThat(
            this.call(this.operator, "POST", "/api/v0/organizations/" + place.id() + "/archive", null).status()
        ).isEqualTo(200);
    }

    protected final void restoreOrganization(Place place) {
        assertThat(
            this.call(this.operator, "POST", "/api/v0/organizations/" + place.id() + "/restore", null).status()
        ).isEqualTo(200);
    }

    protected final String key(Place place) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select organization_key from organizations where id = ?",
                String.class,
                place.id()
            )
        );
    }

    /// Returns the role of each Organization of the shared Project, by key.
    protected final Map<String, String> roles() {
        Map<String, String> roles = new LinkedHashMap<>();
        this.jdbc.query(
            """
            select o.organization_key, p.participation_role
            from project_organizations p join organizations o on o.id = p.organization_id
            where p.project_id = ?
            order by o.organization_key
            """,
            row -> {
                roles.put(Objects.requireNonNull(row.getString(1)), Objects.requireNonNull(row.getString(2)));
            },
            this.shared.id()
        );
        return roles;
    }

    protected final int count(String table) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                table.equals("project_invitations")
                    ? "select count(*) from project_invitations"
                    : "select count(*) from organization_affiliations",
                Integer.class
            )
        );
    }

    /// Returns everything that the history of the shared Project says, as an owner reads it.
    protected final String history(Place owner) {
        Answer answer = this.get(
            owner.administrator(),
            owner.at("projects/" + this.shared.id() + "/history") + "&pageSize=100"
        );
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        return answer.data().toString();
    }

    /// Returns the open invitations as stored.
    protected final List<@Nullable String> openInvitations() {
        return this.jdbc.queryForList(
            "select invitation::text from project_invitations invitation order by 1",
            String.class
        );
    }

    /// Records a membership in an Organization or a Project, as its administrator.
    protected final Answer member(Place place, String resource, UUID person) {
        return this.call(
            place.administrator(),
            "POST",
            place.at(resource + "/" + person + "/memberships"),
            Map.of("startDate", LocalDate.now(ZoneOffset.UTC).toString())
        );
    }

    /// Returns every participation of every Project.
    protected final List<@Nullable String> participations() {
        return this.jdbc.queryForList(
            "select participation::text from project_organizations participation order by 1",
            String.class
        );
    }

    /// Returns every membership record as stored.
    protected final List<@Nullable String> memberships() {
        return this.jdbc.queryForList(
            "select membership::text from organization_affiliations membership order by 1",
            String.class
        );
    }
}
