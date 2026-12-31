package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.delegation.AccessDelegationException;
import io.taskmigo.authorization.role.application.api.RoleAuthorizationService;
import io.taskmigo.authorization.role.application.api.RoleManagementService;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.identity.group.application.api.GroupManagementService;
import io.taskmigo.organization.application.api.OrganizationManagementService;
import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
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
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/// Decides about work and Organizations with the installed access rules, for people who have access to only some of the
/// Organizations.
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
@Tag("feature/ticket-fields")
@Tag("feature/ticket-types")
@Tag("feature/tickets")
class OrganizationAccessIntegrationTest extends AccessScopeTestSupport {

    private static final String AVAILABLE = "/api/v0/me/organizations";
    private static final String ORGANIZATIONS = "/api/v0/organizations";

    /// The default Organization, whose work needs no selection.
    @SuppressWarnings("NotNullFieldNotInitialized")
    private Place home;

    private final ApplicationContext context;

    OrganizationAccessIntegrationTest(ApplicationContext context) {
        super(context);
        this.context = context;
    }

    @BeforeEach
    void setUpDefaultOrganization() {
        UUID administrator = this.person();
        AuditContexts.run(CONTEXT, () -> this.provisioning.setUp(DefaultOrganization.ID, null, List.of(administrator)));
        this.home = new Place(AccessScope.organization(DefaultOrganization.ID), "", administrator);
    }

    /**
     * Verifies that access to the work of one Organization is no access to that of another.
     *
     * Given: work in the default Organization and two others, each with its own Organization Administrator.
     * Expect: everybody reads and changes all kinds of work in their own Organization, and every such request in another
     * one answers 403 without data and stores nothing. The System Operator may do all of it everywhere, and the
     * Administrator of the Instance nothing.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @Tag("requirement:WORKSPACE-BR-0004")
    @Tag("requirement:WORKSPACE-FR-0005")
    @DisplayName("keeps the work of an Organization to those who have access there")
    @Tag("testcase:WORKSPACE-TC-0041:EG1gVex9")
    @Tag("testcase:WORKSPACE-TC-0135:A1f2AWfh")
    void shouldRefuseWorkWhenAccessBelongsToOtherOrganization() {
        // Arrange
        List<Place> places = List.of(this.home, this.organization, this.otherOrganization);
        Map<Place, Work> works = new LinkedHashMap<>();
        places.forEach(place -> works.put(place, this.work(place)));

        for (Place place : places) {
            Work work = Objects.requireNonNull(works.get(place));
            for (Place own : places) {
                List<@Nullable String> before = this.storedWork();

                // Act
                Map<String, Answer> answers = this.everything(own.administrator(), place, work);

                // Assert
                if (own == place) {
                    assertThat(answers).allSatisfy((request, answer) ->
                        assertThat(answer.status()).as("%s: %s", request, answer.json()).isBetween(200, 201)
                    );
                } else {
                    assertRefused(answers);
                    assertThat(this.storedWork()).isEqualTo(before);
                }
            }
            assertRefused(this.everything(this.administrator, place, work));
            assertThat(this.everything(this.operator, place, work)).allSatisfy((request, answer) ->
                assertThat(answer.status()).as("%s: %s", request, answer.json()).isBetween(200, 201)
            );
        }
    }

    /**
     * Verifies that neither the Instance nor a Project opens the work of an Organization.
     *
     * Given: a User with a Role of the Instance that allows everything there, and the administrator of a Project.
     * Expect: neither reads work of the default Organization or of the Organization of the Project, and the
     * administrator of the Project reads the work of the Project only.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @DisplayName("refuses Organization work to those who have access only in the Instance or a Project")
    @Tag("testcase:WORKSPACE-TC-0035:JMXVq7jo")
    @Tag("testcase:WORKSPACE-TC-0136:BjUIKTeH")
    void shouldRefuseWorkWhenAccessIsNotInOrganization() {
        // Arrange
        UUID person = this.person(this.installed.role("administrator"));

        // Act + Assert
        assertThat(this.get(person, "/api/v0/roles").status()).isEqualTo(200);
        for (String resource : List.of("tickets", "ticket-types", "ticket-fields")) {
            assertThat(this.get(person, "/api/v0/" + resource).status()).isEqualTo(403);
            assertThat(this.get(person, this.organization.at(resource)).status()).isEqualTo(403);
            assertThat(this.get(this.project.administrator(), this.organization.at(resource)).status()).isEqualTo(403);
            assertThat(this.get(person, this.project.at(resource)).status()).isEqualTo(403);
            assertThat(this.get(this.project.administrator(), this.project.at(resource)).status()).isEqualTo(200);
        }
    }

    /**
     * Verifies which Organizations a User is told about.
     *
     * Given: a parent with a child that has a Reader of Tickets, an archived Organization, and people with access to none,
     * one or all of them.
     * Expect: everybody sees exactly the Organizations of which they can open a page, with the parent only when that one
     * is among them, and archived ones too. Losing the Role ends it at once.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0005")
    @Tag("requirement:WORKSPACE-UI-0002")
    @DisplayName("lists only the Organizations that the User can open")
    @Tag("testcase:WORKSPACE-TC-0138:Y8ekLw3w")
    void shouldListOnlyAccessibleOrganizationsWhenUserAsks() {
        // Arrange
        UUID child = this.create("child", this.organization.id(), this.organization.administrator()).id();
        Place below = new Place(
            AccessScope.organization(child),
            "?organizationId=" + child,
            this.organization.administrator()
        );
        UUID reader = this.person();
        UUID readers = this.role(
            below,
            "reader",
            this.create(
                below.administrator(),
                below,
                "statements",
                request("read_tickets", "allow", "GET", "/api/v0/tickets")
            )
        );
        assertThat(this.grant(below.administrator(), below, reader, readers).status()).isEqualTo(200);
        assertThat(
            this.call(
                this.operator,
                "POST",
                ORGANIZATIONS + "/" + this.otherOrganization.id() + "/archive",
                null
            ).status()
        ).isEqualTo(200);

        // Act + Assert
        assertThat(this.available(this.person())).isEmpty();
        assertThat(this.available(this.administrator)).isEmpty();
        assertThat(this.available(this.project.administrator())).isEmpty();
        assertThat(this.available(this.home.administrator())).containsExactly("default");
        assertThat(this.available(this.otherOrganization.administrator())).containsExactly("second");
        assertThat(this.available(this.organization.administrator())).containsExactly("child", "first");
        assertThat(this.available(this.operator)).containsExactly("child", "default", "first", "second");

        Answer readable = this.get(reader, AVAILABLE);
        assertThat(readable.data()).hasSize(1);
        assertThat(readable.data().path(0).path("key").asString()).isEqualTo("child");
        assertThat(readable.data().path(0).path("parentId").isNull()).isTrue();
        assertThat(readable.json().toString()).doesNotContain(this.organization.id().toString());
        assertThat(
            this.get(this.organization.administrator(), AVAILABLE).data().path(0).path("parentId").asString()
        ).isEqualTo(this.organization.id().toString());

        assertThat(this.grant(below.administrator(), below, reader).status()).isEqualTo(200);
        assertThat(this.available(reader)).isEmpty();
    }

    /**
     * Verifies that a new Organization is ready to use by the administrators that its creator named, and nobody else.
     *
     * Given: an Administrator of the Instance who creates an Organization below another one for a User, and the
     * administrator of that parent.
     * Expect: the named User can give access and create work there at once. The creator, who may still manage the
     * Organization, and the administrator of the parent have no access to its work and access rules.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:AUTHORIZATION-FR-0019")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @DisplayName("gives a new Organization only the administrators that were named")
    @Tag("testcase:WORKSPACE-TC-0035:JMXVq7jo")
    @Tag("testcase:WORKSPACE-TC-0139:NQDZI9f1")
    void shouldGiveAccessOnlyToNamedAdministratorsWhenOrganizationIsCreated() {
        // Arrange
        UUID named = this.person();

        // Act
        Answer created = this.create(this.administrator, "acme", this.organization.id(), named);

        // Assert
        Place place = new Place(AccessScope.organization(created.id()), "?organizationId=" + created.id(), named);
        assertThat(created.status()).isEqualTo(201);
        this.work(place);
        this.group(place, "team");
        assertThat(this.get(named, place.at("roles")).codes()).containsExactly("organization-administrator");
        assertThat(this.get(named, ORGANIZATIONS).status()).isEqualTo(403);
        assertThat(this.get(this.administrator, ORGANIZATIONS + "/" + created.id()).status()).isEqualTo(200);
        for (UUID other : List.of(this.administrator, this.organization.administrator())) {
            assertThat(this.get(other, place.at("tickets")).status()).isEqualTo(403);
            assertThat(this.get(other, place.at("roles")).status()).isEqualTo(403);
        }
    }

    /**
     * Verifies that an Organization is never created without somebody who can administer it.
     *
     * Given: requests that name nobody, an unknown identity, the System User, or a User who may not sign in, some of them
     * beside somebody who could administer it.
     * Expect: a request that names nobody is invalid, each of the others answers 400 with the same reason, and neither the Organization nor any access rule is stored.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @Tag("requirement:AUTHORIZATION-FR-0019")
    @DisplayName("creates no Organization without an administrator")
    @Tag("testcase:WORKSPACE-TC-0140:Vm9LMR0T")
    void shouldCreateNothingWhenAdministratorCannotBeNamed() {
        // Arrange
        UUID eligible = this.person();
        UUID retained = this.person();
        assertThat(this.call(this.administrator, "DELETE", "/api/v0/users/" + retained, null).status()).isEqualTo(200);
        UUID system = UUID.fromString(
            String.valueOf(this.jdbc.queryForMap("select id from users where username = 'system'").get("id"))
        );
        List<@Nullable String> before = this.stored();

        // Act
        Answer empty = this.create(this.administrator, "acme", null);
        Answer missing = this.call(this.administrator, "POST", ORGANIZATIONS, Map.of("key", "acme", "name", "Acme"));
        List<Answer> answers = Stream.of(
            List.of(UUID.randomUUID()),
            List.of(system),
            List.of(retained),
            List.of(eligible, UUID.randomUUID())
        )
            .map(administrators -> this.create(this.administrator, "acme", null, administrators.toArray(UUID[]::new)))
            .toList();

        // Assert
        assertThat(List.of(empty, missing)).allSatisfy(answer ->
            assertThat(answer.status()).as("%s", answer.json()).isEqualTo(422)
        );
        assertThat(answers).allSatisfy(answer -> assertThat(answer.status()).as("%s", answer.json()).isEqualTo(400));
        assertThat(answers.stream().map(answer -> answer.json().path("error").path("message").asString()))
            .hasSize(4)
            .containsOnly(answers.getLast().json().path("error").path("message").asString());
        assertThat(this.stored()).isEqualTo(before);
        assertThat(this.jdbc.queryForList("select 1 from organizations where organization_key = 'acme'")).isEmpty();
        assertThat(this.create(this.administrator, "acme", null, eligible).status()).isEqualTo(201);
    }

    /**
     * Verifies that archiving an Organization also keeps its access rules as they are.
     *
     * Given: an archived Organization with work, its administrator and the System Operator.
     * Expect: both still read its work and access rules, and describe its Tickets for an expression. Changing access rules
     * is refused, while changing work reports the conflict. Both work again after it is restored.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @DisplayName("keeps the access rules of an archived Organization readable and unchanged")
    @Tag("testcase:WORKSPACE-TC-0143:UPxosYx2")
    void shouldRefuseChangeOfAccessWhenOrganizationIsArchived() {
        // Arrange
        Place place = this.organization;
        Work work = this.work(place);
        String address = ORGANIZATIONS + "/" + place.id();
        String ticket = place.at("tickets/" + work.ticket());
        Map<String, Object> title = Map.of("title", "Changed");
        Map<String, Object> analysis = Map.of("context", "tickets.list", "source", "object.score > 1");
        // A new User joins the Global Group, so they exist before the stored access is read.
        UUID newcomer = this.person();
        assertThat(this.call(this.administrator, "POST", address + "/archive", null).status()).isEqualTo(200);
        List<@Nullable String> before = this.stored();

        for (UUID person : List.of(place.administrator(), this.operator)) {
            // Act
            Answer rules = this.get(person, place.at("roles"));
            Answer role = this.call(
                person,
                "POST",
                place.at("roles"),
                Map.of("code", "late_role", "displayName", "Late")
            );
            Answer change = this.call(person, "PATCH", ticket, title);

            // Assert
            assertThat(rules.codes()).containsExactly("organization-administrator");
            assertThat(role.status()).isEqualTo(403);
            assertThat(this.grant(person, place, newcomer).status()).isEqualTo(403);
            assertThat(this.get(person, ticket).status()).isEqualTo(200);
            assertThat(this.call(person, "POST", place.at("language/analyze"), analysis).status()).isEqualTo(200);
            assertThat(change.status()).isEqualTo(409);
        }
        assertThat(this.stored()).isEqualTo(before);

        assertThat(this.call(this.administrator, "POST", address + "/restore", null).status()).isEqualTo(200);
        this.role(place, "late_role");
        assertThat(this.call(place.administrator(), "PATCH", ticket, title).status()).isEqualTo(200);
    }

    /**
     * Verifies that a change of access that was accepted before an Organization was archived is not stored afterwards.
     *
     * Given: an Organization that was archived after the request to change its access rules was accepted.
     * Expect: creating a rule, a Role or a Group is refused in the transaction of the change, and nothing is stored.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @Tag("requirement:WORKSPACE-FR-0004")
    @DisplayName("refuses a change of access that reaches an Organization after it was archived")
    @Tag("testcase:WORKSPACE-TC-0176:nsaHFPBE")
    void shouldRefuseAcceptedChangeOfAccessWhenOrganizationWasArchived() {
        // Arrange
        Place place = this.organization;
        String archive = ORGANIZATIONS + "/" + place.id() + "/archive";
        assertThat(this.call(this.administrator, "POST", archive, null).status()).isEqualTo(200);
        List<@Nullable String> before = this.stored();
        RoleAuthorizationService rules = this.context.getBean(RoleAuthorizationService.class);
        RoleManagementService roles = this.context.getBean(RoleManagementService.class);
        GroupManagementService groups = this.context.getBean(GroupManagementService.class);
        AccessDelegation everything = _ -> {};
        StatementDefinition rule = new StatementDefinition(
            "late_rule",
            null,
            Effect.ALLOW,
            Scope.REQUEST,
            "GET",
            "/api/v0/tickets",
            "true",
            Applicability.exact(place.scope())
        );

        // Act + Assert
        for (Runnable change : List.<Runnable>of(
            () -> rules.createStatement(place.scope(), rule, List.of(), everything),
            () -> roles.create(place.scope(), "late_role", "Late", null, null, null, everything),
            () -> groups.create(place.scope(), "late_group", "Late", null, null, null, everything)
        )) {
            assertThatThrownBy(() -> AuditContexts.run(CONTEXT, change)).isInstanceOf(AccessDelegationException.class);
        }
        assertThat(this.stored()).isEqualTo(before);
    }

    /**
     * Verifies that a change of access that arrives while its Organization is being archived is refused.
     *
     * Given: an archiving that is made and not yet stored, so the request is still accepted.
     * Expect: the change waits for the archiving, answers 403 and stores nothing.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @Tag("requirement:WORKSPACE-FR-0004")
    @DisplayName("refuses a change of access that arrives while the Organization is being archived")
    @Tag("testcase:WORKSPACE-TC-0177:nc8iSrJA")
    void shouldRefuseChangeOfAccessWhenOrganizationIsBeingArchived() throws Exception {
        List<String> changes = List.of(
            "create rule",
            "delete rule",
            "create role",
            "change role rules",
            "delete role",
            "create group",
            "change group",
            "delete group",
            "grant"
        );
        for (int index = 0; index < changes.size(); index++) {
            // Arrange
            String change = changes.get(index);
            Place place = this.organization("race-" + index);
            UUID administrator = place.administrator();
            UUID rule = this.create(
                administrator,
                place,
                "statements",
                request("ticket_listing", "allow", "GET", "/api/v0/tickets")
            );
            UUID role = this.role(place, "early_role");
            UUID group = this.group(place, "early_group");
            UUID person = this.person();
            Supplier<Answer> request = switch (change) {
                case "create rule" -> () ->
                    this.call(
                        administrator,
                        "POST",
                        place.at("statements"),
                        request("late_rule", "allow", "GET", "/api/v0/tickets")
                    );
                case "delete rule" -> () -> this.call(administrator, "DELETE", place.at("statements/" + rule), null);
                case "create role" -> () ->
                    this.call(
                        administrator,
                        "POST",
                        place.at("roles"),
                        Map.of("code", "late_role", "displayName", "Late")
                    );
                case "change role rules" -> () -> this.setStatements(administrator, place, role, rule);
                case "delete role" -> () -> this.call(administrator, "DELETE", place.at("roles/" + role), null);
                case "create group" -> () ->
                    this.call(
                        administrator,
                        "POST",
                        place.at("groups"),
                        Map.of("code", "late_group", "displayName", "Late")
                    );
                case "change group" -> () ->
                    this.call(administrator, "PATCH", place.at("groups/" + group), Map.of("roleIds", List.of(role)));
                case "delete group" -> () -> this.call(administrator, "DELETE", place.at("groups/" + group), null);
                default -> () -> this.grant(administrator, place, person, role);
            };
            List<@Nullable String> before = this.stored();
            int history = this.historySize();

            // Act
            Answer answer = this.whileOpen(() -> this.archive(place), request);

            // Assert
            assertThat(answer.status()).as("%s: %s", change, answer.json()).isEqualTo(403);
            assertThat(this.stored()).as(change).isEqualTo(before);
            // Only the archiving itself is recorded.
            assertThat(this.historySize())
                .as(change)
                .isEqualTo(history + 1);
        }
    }

    /**
     * Verifies that archiving an Organization waits for a change of its access that is being saved.
     *
     * Given: a new Role whose transaction is not finished.
     * Expect: the archiving waits, then succeeds, and the Role is stored.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @Tag("requirement:WORKSPACE-FR-0004")
    @DisplayName("archives an Organization only after a change of its access that is being saved")
    @Tag("testcase:WORKSPACE-TC-0178:kLKQlWh5")
    void shouldWaitForChangeOfAccessWhenOrganizationIsArchived() throws Exception {
        // Arrange
        Place place = this.organization;
        String archive = ORGANIZATIONS + "/" + place.id() + "/archive";
        RoleManagementService roles = this.context.getBean(RoleManagementService.class);

        // Act
        Answer answer = this.whileOpen(
            () ->
                AuditContexts.run(CONTEXT, () ->
                    roles.create(place.scope(), "saved_role", "Saved", null, null, null, _ -> {})
                ),
            () -> this.call(this.administrator, "POST", archive, null)
        );

        // Assert
        assertThat(answer.status()).isEqualTo(200);
        assertThat(this.get(place.administrator(), place.at("roles")).codes()).contains("saved_role");
    }

    private void archive(Place place) {
        OrganizationManagementService management = this.context.getBean(OrganizationManagementService.class);
        AuditContexts.run(CONTEXT, () -> management.archive(place.id()));
    }

    private int historySize() {
        return Objects.requireNonNull(this.jdbc.queryForObject("select count(*) from audit_logs", Integer.class));
    }

    /// Sends a request while a change is made and not yet stored, and answers once both are done. The request has to
    /// wait for the change.
    private Answer whileOpen(Runnable change, Supplier<Answer> request) throws Exception {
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

    /**
     * Verifies that the creator of a Ticket sees its history in every Organization.
     *
     * Given: a User in the Global Group who may create Tickets in one Organization, and nothing else there.
     * Expect: they read the history of their own Ticket and not that of another one, there and not through the default
     * Organization. The administrator of the Organization, who can read the Ticket, cannot read its history either, while
     * the System Operator can.
     */
    @Test
    @Tag("requirement:AUDIT-FR-0012")
    @Tag("requirement:AUTHORIZATION-BR-0032")
    @DisplayName("shows the creator the history of a Ticket in any Organization")
    @Tag("testcase:WORKSPACE-TC-0132:33MNv0aB")
    void shouldReadOwnHistoryWhenTicketBelongsToOrganization() {
        // Arrange
        Place place = this.organization;
        Work other = this.work(place);
        UUID creators = this.role(
            place,
            "creator",
            this.create(
                place.administrator(),
                place,
                "statements",
                request("create", "allow", "POST", "/api/v0/tickets")
            ),
            this.create(
                place.administrator(),
                place,
                "statements",
                request("view_tickets", "allow", "GET", "/api/v0/tickets(/[^/]+)?")
            ),
            this.create(
                place.administrator(),
                place,
                "statements",
                object("viewed_tickets", "allow", "GET", "/api/v0/tickets(/[^/]+)?", "true")
            )
        );
        UUID person = this.person();
        assertThat(this.grant(place.administrator(), place, person, creators).status()).isEqualTo(200);

        // Act
        String own = this.ticket(person, place, other.type()).toString();

        // Assert
        assertThat(this.get(person, place.at("tickets/" + own + "/history")).status()).isEqualTo(200);
        assertThat(this.get(person, place.at("tickets/" + other.ticket() + "/history")).status()).isEqualTo(404);
        assertThat(this.get(person, this.home.at("tickets/" + own + "/history")).status()).isEqualTo(404);
        assertThat(this.get(place.administrator(), place.at("tickets/" + own)).status()).isEqualTo(200);
        assertThat(this.get(place.administrator(), place.at("tickets/" + own + "/history")).status()).isEqualTo(404);
        assertThat(this.get(this.operator, place.at("tickets/" + own + "/history")).status()).isEqualTo(200);
    }

    /**
     * Verifies that a creator who can no longer view a Ticket is refused its history.
     *
     * Given: a User who created a Ticket in an Organization and read its history there.
     * Expect: once the User may only create there, or is removed from the Organization, the history is refused like that
     * of an unknown Ticket.
     */
    @Test
    @Tag("requirement:AUDIT-FR-0012")
    @DisplayName("[#721] refuses the history of a Ticket to its creator who can no longer view it")
    @Tag("testcase:WORKSPACE-TC-0184:OyWjDC8W")
    void shouldRefuseOwnHistoryWhenCreatorLostAccess() {
        // Arrange
        Place place = this.organization;
        Work other = this.work(place);
        UUID create = this.create(
            place.administrator(),
            place,
            "statements",
            request("create", "allow", "POST", "/api/v0/tickets")
        );
        UUID view = this.create(
            place.administrator(),
            place,
            "statements",
            request("view_tickets", "allow", "GET", "/api/v0/tickets(/[^/]+)?")
        );
        UUID creators = this.role(place, "creator", create);
        UUID seen = this.create(
            place.administrator(),
            place,
            "statements",
            object("viewed_tickets", "allow", "GET", "/api/v0/tickets(/[^/]+)?", "true")
        );
        UUID viewers = this.role(place, "viewer", view, seen);
        UUID person = this.person();
        assertThat(this.grant(place.administrator(), place, person, creators, viewers).status()).isEqualTo(200);
        String own = this.ticket(person, place, other.type()).toString();
        String history = place.at("tickets/" + own + "/history");
        assertThat(this.get(person, history).status()).isEqualTo(200);

        // Act
        assertThat(this.grant(place.administrator(), place, person, creators).status()).isEqualTo(200);
        Answer unseen = this.get(person, history);
        assertThat(this.grant(place.administrator(), place, person).status()).isEqualTo(200);
        Answer removed = this.get(person, history);

        // Assert
        assertThat(this.get(person, place.at("tickets/" + own)).status()).isEqualTo(403);
        assertThat(unseen.status()).isEqualTo(404);
        assertThat(removed.status()).isEqualTo(404);
        assertThat(removed.json().path("data").isMissingNode() || removed.json().path("data").isNull()).isTrue();
    }

    /**
     * Verifies that an access rule that hides one Ticket from its creator also hides that Ticket's history.
     *
     * Given: a User who created two Tickets in an Organization and read their history there.
     * Expect: once a rule denies the view of one of them, its history is refused like that of an unknown Ticket, while
     * the history of the other stays readable.
     */
    @Test
    @Tag("requirement:AUDIT-FR-0012")
    @Tag("requirement:AUTHORIZATION-BR-0032")
    @DisplayName("[#721] refuses the history of a Ticket that an access rule hides from its creator")
    @Tag("testcase:WORKSPACE-TC-0185:kGirK9-h")
    void shouldRefuseOwnHistoryWhenRuleHidesTicket() {
        // Arrange
        Place place = this.organization;
        Work other = this.work(place);
        UUID create = this.create(
            place.administrator(),
            place,
            "statements",
            request("create", "allow", "POST", "/api/v0/tickets")
        );
        UUID view = this.create(
            place.administrator(),
            place,
            "statements",
            request("view_tickets", "allow", "GET", "/api/v0/tickets(/[^/]+)?")
        );
        UUID seen = this.create(
            place.administrator(),
            place,
            "statements",
            object("viewed_tickets", "allow", "GET", "/api/v0/tickets(/[^/]+)?", "true")
        );
        UUID hidden = this.create(
            place.administrator(),
            place,
            "statements",
            object("hidden_tickets", "deny", "GET", "/api/v0/tickets(/[^/]+)?", "object.score < 3")
        );
        UUID creators = this.role(place, "creator", create);
        UUID viewers = this.role(place, "viewer", view, seen);
        UUID limited = this.role(place, "limited", hidden);
        UUID person = this.person();
        assertThat(this.grant(place.administrator(), place, person, creators, viewers).status()).isEqualTo(200);
        String open = "tickets/" + this.ticket(person, place, other.type());
        String low = "tickets/" + this.ticket(person, place, other.type(), 1);
        assertThat(this.get(person, place.at(low + "/history")).status()).isEqualTo(200);

        // Act
        assertThat(this.grant(place.administrator(), place, person, creators, viewers, limited).status()).isEqualTo(
            200
        );
        Answer refused = this.get(person, place.at(low + "/history"));

        // Assert
        assertThat(this.get(person, place.at(low)).status()).isEqualTo(404);
        assertThat(refused.status()).isEqualTo(404);
        assertThat(refused.json().path("data").isMissingNode() || refused.json().path("data").isNull()).isTrue();
        assertThat(this.get(person, place.at(open + "/history")).status()).isEqualTo(200);
    }

    /**
     * Verifies that an expression editor learns only about lists that the User may open.
     *
     * Given: the administrator of an Organization, and a selection for a list of the Instance.
     * Expect: the Fields of the own Organization are described, those of the default one and lists of the Instance are
     * refused, with and without the selection.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @Tag("requirement:WORKSPACE-FR-0005")
    @DisplayName("describes only lists of the Organization that the User can open")
    @Tag("testcase:WORKSPACE-TC-0145:lwGE65Tq")
    void shouldRefuseLanguageWhenListIsOutOfReach() {
        // Arrange
        this.work(this.organization);
        UUID person = this.organization.administrator();
        String schema = "language/schema" + this.organization.query() + "&context=";

        // Act + Assert
        assertThat(
            this.get(person, "/api/v0/" + schema + "tickets.list")
                .json()
                .toString()
        ).contains("object.score");
        assertThat(this.get(person, "/api/v0/" + schema + "access-control.roles.list").status()).isEqualTo(200);
        assertThat(this.get(person, "/api/v0/" + schema + "identity.users.list").status()).isEqualTo(403);
        assertThat(this.get(this.operator, "/api/v0/" + schema + "identity.users.list").status()).isEqualTo(403);
        assertThat(this.get(person, "/api/v0/language/schema?context=tickets.list").status()).isEqualTo(403);
        assertThat(
            this.get(this.operator, "/api/v0/language/schema?context=tickets.list").json().toString()
        ).doesNotContain("object.score");
    }

    /**
     * Verifies that an Organization can use its own Fields in its access rules.
     *
     * Given: an Organization with a number Field "score", its administrator, and another Organization without that Field.
     * Expect: a rule about the Field can be made in the first Organization, hides the Ticket from a reader and is explained
     * by the Statement playground. The same rule is refused in the other Organization and in the Instance.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @Tag("requirement:AUTHORIZATION-UI-0003")
    @DisplayName("lets a rule of an Organization name its Fields")
    @Tag("testcase:WORKSPACE-TC-0134:jQZNtfHy")
    void shouldUseFieldsOfOrganizationWhenRuleBelongsToIt() {
        // Arrange
        Place place = this.organization;
        Work work = this.work(place);
        Map<String, Object> rule = object("low_scores", "allow", "GET", "/api/v0/tickets(/[^/]+)?", "object.score < 3");
        UUID open = this.create(
            place.administrator(),
            place,
            "statements",
            request("open_tickets", "allow", "GET", "/api/v0/tickets(/[^/]+)?")
        );

        // Act
        UUID low = this.create(place.administrator(), place, "statements", rule);
        UUID reader = this.person();
        assertThat(
            this.grant(place.administrator(), place, reader, this.role(place, "reader", open, low)).status()
        ).isEqualTo(200);

        // Assert
        assertThat(this.get(reader, place.at("tickets")).data()).isEmpty();
        assertThat(this.get(reader, place.at("tickets/" + work.ticket())).status()).isEqualTo(404);
        assertThat(
            this.call(
                this.otherOrganization.administrator(),
                "POST",
                this.otherOrganization.at("statements"),
                rule
            ).status()
        ).isEqualTo(400);
        assertThat(this.call(this.administrator, "POST", "/api/v0/statements", rule).status()).isEqualTo(400);

        String operations = "/api/v0/statement-playground/operations";
        assertThat(
            this.get(this.operator, operations + place.query())
                .json()
                .toString()
        ).contains("\"score\"");
        assertThat(this.get(this.operator, operations).json().toString()).doesNotContain("\"score\"");
        Map<String, Object> input = Map.of(
            "user",
            this.username(reader),
            "method",
            "GET",
            "path",
            "/api/v0/tickets",
            "organizationId",
            place.id(),
            "object",
            Map.of("score", 7)
        );
        Answer run = this.call(
            this.operator,
            "POST",
            "/api/v0/statement-playground/runs",
            Map.of("inputs", List.of(input))
        );
        assertThat(run.status()).as("%s", run.json()).isEqualTo(200);
        assertThat(run.data().toString()).contains("low_scores");
    }

    /**
     * Verifies who is listed as having access in an Organization.
     *
     * Given: an Organization with its administrator, a member of a Group and somebody who lost their Role, and people with
     * access elsewhere.
     * Expect: its administrator sees the first two with what was assigned to them directly, page by page and by name, and
     * nobody of another Organization. The Instance has no such list.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @DisplayName("lists the people who have access in an Organization")
    @Tag("testcase:ACCESS-TC-0169:kBYOX_Pe")
    void shouldListHoldersWhenAdministratorAsks() {
        // Arrange
        Place place = this.organization;
        UUID role = this.role(place, "helper");
        UUID group = this.group(place, "team", role);
        UUID member = this.person();
        UUID former = this.person();
        assertThat(
            this.call(
                place.administrator(),
                "PATCH",
                place.at("grants/users/" + member),
                Map.of("groupIds", List.of(group))
            ).status()
        ).isEqualTo(200);
        assertThat(this.grant(place.administrator(), place, former, role).status()).isEqualTo(200);
        assertThat(this.grant(place.administrator(), place, former).status()).isEqualTo(200);

        // Act
        Answer holders = this.get(place.administrator(), place.at("grants/users"));
        Answer named = this.get(
            place.administrator(),
            place.at("grants/users") + "&filterBy=object.username==%22" + this.username(member) + "%22"
        );
        Answer second = this.get(place.administrator(), place.at("grants/users") + "&page=2&pageSize=1");

        // Assert
        assertThat(holders.data().findValuesAsString("userId")).containsExactlyInAnyOrder(
            place.administrator().toString(),
            member.toString()
        );
        assertThat(named.data()).hasSize(1);
        assertThat(named.data().path(0).path("groups").findValuesAsString("code")).containsExactly("team");
        assertThat(named.data().path(0).path("roles")).isEmpty();
        assertThat(second.data()).hasSize(1);
        assertThat(this.get(place.administrator(), this.otherOrganization.at("grants/users")).status()).isEqualTo(403);
        assertThat(this.get(this.operator, "/api/v0/grants/users").status()).isEqualTo(403);
    }

    /**
     * Verifies that the list of people with access names only people who can use it.
     *
     * Given: two members of an Organization of whom one was suspended and one disabled, with their grants still stored.
     * Expect: neither is listed.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @DisplayName("leaves people who are not active out of those who have access")
    @Tag("testcase:ACCESS-TC-0164:K17HDvLh")
    void shouldNotListHolderWhenUserIsNotActive() {
        // Arrange
        Place place = this.organization;
        UUID role = this.role(place, "helper");
        UUID suspended = this.person();
        UUID disabled = this.person();
        assertThat(this.grant(place.administrator(), place, suspended, role).status()).isEqualTo(200);
        assertThat(this.grant(place.administrator(), place, disabled, role).status()).isEqualTo(200);
        String holders = place.at("grants/users");
        assertThat(this.get(place.administrator(), holders).data()).hasSize(3);

        // Act
        this.jdbc.update("update users set status = 'SUSPENDED' where id = ?", suspended);
        this.jdbc.update("update users set status = 'DISABLED' where id = ?", disabled);

        // Assert
        assertThat(this.get(place.administrator(), holders).data().findValuesAsString("userId")).containsExactly(
            place.administrator().toString()
        );
    }

    private Answer create(String key, @Nullable UUID parentId, UUID... administrators) {
        return this.create(this.administrator, key, parentId, administrators);
    }

    private Answer create(UUID person, String key, @Nullable UUID parentId, UUID... administrators) {
        Map<String, @Nullable Object> body = new LinkedHashMap<>();
        body.put("key", key);
        body.put("name", key);
        body.put("parentId", parentId);
        body.put("administratorIds", administrators);
        return this.call(person, "POST", ORGANIZATIONS, body);
    }

    private List<String> available(UUID person) {
        Answer answer = this.get(person, AVAILABLE);
        assertThat(answer.status()).isEqualTo(200);
        return answer.data().findValuesAsString("key");
    }

    /// Creates a Field, a Type, a Ticket and a discussion with a comment as the administrator of the Organization.
    private Work work(Place place) {
        UUID by = place.administrator();
        UUID field = this.create(
            by,
            place,
            "ticket-fields",
            Map.of("key", "score", "labels", Map.of("en", "Score"), "dataType", "NUMBER")
        );
        UUID type = this.create(
            by,
            place,
            "ticket-types",
            Map.of("key", "task", "name", "Task", "fields", List.of(Map.of("fieldId", field, "required", false)))
        );
        UUID ticket = this.ticket(by, place, type);
        UUID discussion = this.create(
            by,
            place,
            "tickets/" + ticket + "/discussions",
            Map.of("title", "Topic", "description", "Text")
        );
        UUID comment = this.create(
            by,
            place,
            "tickets/" + ticket + "/discussions/" + discussion + "/comments",
            Map.of("body", "Comment")
        );
        return new Work(field, type, ticket, discussion, comment);
    }

    private UUID ticket(UUID person, Place place, UUID type) {
        return this.ticket(person, place, type, 5);
    }

    private UUID ticket(UUID person, Place place, UUID type, int score) {
        return this.create(
            person,
            place,
            "tickets",
            Map.of(
                "ticketTypeId",
                type,
                "title",
                "Secret of " + place.id(),
                "status",
                "OPEN",
                "customFields",
                Map.of("score", score)
            )
        );
    }

    /// Reads and changes every kind of work. The changes can be repeated.
    private Map<String, Answer> everything(UUID person, Place place, Work work) {
        String ticket = "tickets/" + work.ticket();
        String discussion = ticket + "/discussions/" + work.discussion();
        Map<String, Answer> answers = new LinkedHashMap<>();
        for (String path : List.of(
            "tickets",
            ticket,
            ticket + "/history",
            ticket + "/discussions",
            discussion,
            discussion + "/comments",
            "ticket-types",
            "ticket-types/" + work.type(),
            "ticket-types/" + work.type() + "/templates",
            "ticket-fields",
            "ticket-fields/" + work.field()
        )) {
            answers.put("GET " + path, this.get(person, place.at(path)));
        }
        answers.put("change of the Ticket", this.call(person, "PATCH", place.at(ticket), Map.of("title", unique("T"))));
        answers.put(
            "new comment",
            this.call(person, "POST", place.at(discussion + "/comments"), Map.of("body", "Another"))
        );
        answers.put(
            "change of the Type",
            this.call(person, "PATCH", place.at("ticket-types/" + work.type()), Map.of("name", unique("Type")))
        );
        answers.put(
            "change of the Field",
            this.call(
                person,
                "PATCH",
                place.at("ticket-fields/" + work.field()),
                Map.of("labels", Map.of("en", unique("Field")))
            )
        );
        return answers;
    }

    /// History is refused like that of an unknown Ticket (AUDIT-FR-0012), because every User may ask for the history of
    /// Tickets and only their creator gets one.
    private static void assertRefused(Map<String, Answer> answers) {
        assertThat(answers).allSatisfy((request, answer) -> {
            assertThat(answer.status())
                .as("%s: %s", request, answer.json())
                .isEqualTo(request.endsWith("/history") ? 404 : 403);
            assertThat(answer.json().toString()).doesNotContain("Secret", "score", "Topic");
        });
    }

    private List<@Nullable String> storedWork() {
        return this.jdbc.queryForList(
            """
            select 'ticket ' || t::text from tickets t
            union all select 'comment ' || t::text from ticket_comments t
            union all select 'type ' || t::text from ticket_types t
            union all select 'field ' || t::text from ticket_field_registry t
            order by 1
            """,
            String.class
        );
    }

    /// Names one of each kind of work in an Organization.
    private record Work(UUID field, UUID type, UUID ticket, UUID discussion, UUID comment) {}
}
