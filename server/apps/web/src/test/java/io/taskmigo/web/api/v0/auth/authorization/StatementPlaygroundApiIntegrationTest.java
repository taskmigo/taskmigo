package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import io.taskmigo.ticket.type.application.api.TicketFieldSpec;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DefaultOrganizationAccess;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateGroupRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateRoleRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import jakarta.persistence.EntityManagerFactory;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.IntStream;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.HttpClientErrorException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Tag("feature/access")
@Tag("feature/search")
@Tag("feature/tickets")
class StatementPlaygroundApiIntegrationTest extends ApiIntegrationTestSupport {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();

    private static final String OPERATIONS =
        "/api/v0/statement-playground/operations?organizationId=" + OWNER.organizationId();
    private static final String RUNS = "/api/v0/statement-playground/runs";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final TicketTypeService ticketTypes;
    private final TicketFieldService ticketFields;
    private final TicketService tickets;
    private final EffectiveStatementResolver effectiveStatements;
    private final SubjectGrantAssignmentService grants;
    private final AccessScopeProvisioningService access;
    private final JdbcTemplate jdbc;
    private final Statistics statistics;

    StatementPlaygroundApiIntegrationTest(
        TicketTypeService ticketTypes,
        TicketFieldService ticketFields,
        TicketService tickets,
        EffectiveStatementResolver effectiveStatements,
        SubjectGrantAssignmentService grants,
        AccessScopeProvisioningService access,
        JdbcTemplate jdbc,
        EntityManagerFactory entityManagerFactory
    ) {
        this.ticketTypes = ticketTypes;
        this.ticketFields = ticketFields;
        this.tickets = tickets;
        this.effectiveStatements = effectiveStatements;
        this.grants = grants;
        this.access = access;
        this.jdbc = jdbc;
        this.statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        this.statistics.setStatisticsEnabled(true);
    }

    /// Tickets belong to an Organization, so rules about them count there.
    @BeforeEach
    void setUpDefaultOrganization() {
        DefaultOrganizationAccess.setUp(this.access, this.api());
    }

    /**
     * Verifies the playground predicts exactly what the database decides after the draft is stored.
     *
     * Given: a Ticket with every custom Field filled, a Ticket with none, and one Object policy per case, tested as a
     * draft and then created and granted.
     * Expect: for both Allow and Deny, the predicted decision of each Ticket equals its presence in the live Ticket
     * list, including comparisons with absent values and with multiple selections.
     */
    @Tag("testcase:TICKETS-TC-0058:jHsArZxc")
    @Tag("testcase:ACCESS-TC-0056:IarTmYNe")
    @ParameterizedTest
    @ValueSource(
        strings = {
            "true",
            "false",
            "object.title == \"Full\"",
            "object.title != \"Full\"",
            "contains(object.title, \"ull\")",
            "object.score > 2",
            "object.score <= 5",
            "object.score != 5",
            "object.score == null",
            "object.score != null",
            "object.score >= 6 || object.title == \"Empty\"",
            "object.severity == \"high\"",
            "object.severity != \"high\"",
            "contains(object.severity, \"high\")",
            "contains(object.severity, \"hig\")",
            "contains(object.tags, \"api\")",
            "object.tags == \"api\"",
            "object.tags != \"api\"",
            "object.tags == null",
            "object.due < \"2027-01-01\"",
            "object.resolvedAt >= \"2026-01-01T00:00:00Z\"",
            "object.flag == true",
            "object.title == object.status",
            "object.note == object.title",
            "object.flag != true",
            "object.note == \"\"",
            "contains(object.note, \"%\")",
            "object.createdBy == principal.id",
            "object.createdBy != principal.id && object.flag == true",
            "object.createdBy == principal.id && (contains(object.title, \"LOCKED\") || object.flag == true)",
            "object.createdBy == principal.id && (object.flag == true || object.score == null)",
        }
    )
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @Tag("requirement:AUTHORIZATION-AC-0013")
    @DisplayName("[#634] predicts the live decision for every ticket")
    void shouldPredictLiveDecisionWhenDraftIsStored(String policy) {
        // Arrange
        UUID typeId = this.ticketTypeWithEveryFieldType();
        this.seedTicket(
            typeId,
            "Full",
            Map.of(
                "score",
                5,
                "severity",
                "high",
                "tags",
                List.of("api", "web"),
                "due",
                "2026-12-24",
                "resolvedAt",
                "2026-12-24T08:00:00Z",
                "flag",
                true,
                "note",
                "100% done"
            )
        );
        this.seedTicket(typeId, "Empty", Map.of());
        List<Map<String, @Nullable Object>> objects = this.listed(typeId);
        assertThat(objects).hasSize(2);

        for (String effect : List.of("deny", "allow")) {
            if (effect.equals("allow")) {
                this.revoke("system_tickets_list_full_access");
            }
            Map<String, Object> draft = draft(effect, "object", "GET", "/api/v0/tickets", policy, List.of());

            // Act
            JsonNode run = this.run(
                draft,
                objects
                    .stream()
                    .map(object -> input("system", "GET", "/api/v0/tickets", object))
                    .toList()
            );
            this.grantToSystem(effect, policy);
            List<@Nullable Object> visible = this.listed(typeId)
                .stream()
                .map(object -> object.get("title"))
                .toList();

            // Assert
            for (int index = 0; index < objects.size(); index++) {
                JsonNode result = run.path("results").path(index);
                Object title = objects.get(index).get("title");
                assertThat(result.path("problems").isEmpty()).as("%s", result).isTrue();
                assertThat(result.path("current").path("allowed").asBoolean()).isEqualTo(effect.equals("deny"));
                assertThat(result.path("withDraft").path("allowed").asBoolean())
                    .as("%s %s for %s", effect, policy, title)
                    .isEqualTo(visible.contains(title));
            }
        }
    }

    /**
     * Verifies a decision names the Statements that made it and every Role and Group they come from.
     *
     * Given: a user who holds a Role directly and also through a Group that inherits another Group, where the Role
     * inherits a child Role with a Request Allow, and a draft Deny assigned to the child Role.
     * Expect: the Allow decides today, the draft decides afterwards, each is listed once with both paths, and the
     * listed Statements are exactly those of the live resolver.
     */
    @Tag("testcase:ACCESS-TC-0057:GCXSAgUz")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @DisplayName("reports the deciding statements and every path they come from")
    void shouldReportDecidingStatementsAndSourcesWhenAccessIsInherited() {
        // Arrange
        UUID allow = this.statement("allow-groups", "allow", "GET", "/api/v0/groups", "return true;");
        UUID other = this.statement("other-path", "allow", "GET", "/api/v0/users", "return true;");
        UUID child = this.role("Child", Set.of());
        UUID parent = this.role("Parent", Set.of(child));
        this.api().roles().replaceStatements(child, List.of(allow, other));
        UUID inner = this.group("Inner", Set.of(), Set.of(parent));
        UUID outer = this.group("Outer", Set.of(inner), Set.of());
        UUID user = this.user("minh.pham", Set.of(parent), Set.of(outer));

        // Act
        JsonNode run = this.run(
            draft("deny", "request", "GET", "/api/v0/groups", "return true;", List.of(child)),
            List.of(input("minh.pham", "GET", "/api/v0/groups", null))
        );

        // Assert
        JsonNode result = run.path("results").path(0);
        assertThat(result.path("current")).isEqualTo(json("{\"allowed\":true,\"decidedIn\":\"REQUEST\"}"));
        assertThat(result.path("withDraft")).isEqualTo(json("{\"allowed\":false,\"decidedIn\":\"REQUEST\"}"));
        assertThat(result.path("draftReach").asString()).isEqualTo("EVALUATED");
        assertThat(result.path("objectEvaluated").asBoolean()).isFalse();
        assertThat(result.path("statements")).hasSize(2);
        JsonNode draftResult = result.path("statements").path(0);
        JsonNode allowResult = result.path("statements").path(1);
        assertThat(draftResult.path("statementId").isNull()).isTrue();
        assertThat(draftResult.path("outcome").asString()).isEqualTo("DENIES");
        assertThat(draftResult.path("decidesWithDraft").asBoolean()).isTrue();
        assertThat(draftResult.path("decidesCurrent").asBoolean()).isFalse();
        assertThat(allowResult.path("statementId").asString()).isEqualTo(allow.toString());
        assertThat(allowResult.path("outcome").asString()).isEqualTo("ALLOWS");
        assertThat(allowResult.path("decidesWithDraft").asBoolean()).isFalse();
        assertThat(allowResult.path("decidesCurrent").asBoolean()).isTrue();
        assertThat(paths(allowResult)).containsExactlyInAnyOrder(
            "Child < Parent < []",
            "Child < Parent < [Outer, Inner]"
        );
        assertThat(paths(draftResult)).isEqualTo(paths(allowResult));
        assertThat(run.path("statements")).hasSize(1);
        assertThat(run.path("statements").path(0).path("code").asString()).isEqualTo("allow-groups");
        assertThat(this.effectiveStatements.resolve(user, AccessScope.INSTANCE))
            .extracting(effective -> effective.statement().id())
            .containsExactlyInAnyOrder(allow, other);
    }

    /**
     * Verifies the playground tells why a draft had no influence on a request.
     *
     * Given: a user without Roles, and drafts for another Role, for another path, and for every user.
     * Expect: the first two leave the decision unchanged and give their reason; the last one is evaluated.
     */
    @ParameterizedTest(name = "{0} {1}")
    @CsvSource({
        "true,  /api/v0/groups, ROLE_NOT_HELD,   false",
        "false, /api/v0/users,  TARGET_MISMATCH, false",
        "false, /api/v0/groups, EVALUATED,       true",
    })
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @DisplayName("reports whether the draft took part")
    void shouldReportDraftReachWhenDraftDoesNotApply(boolean limitToRole, String path, String reach, boolean allowed) {
        // Arrange
        this.user("linh.tran", Set.of(), Set.of());
        List<UUID> roles = limitToRole ? List.of(this.role("Unrelated", Set.of())) : List.of();

        // Act
        JsonNode result = this.run(
            draft("allow", "request", "GET", path, "return true;", roles),
            List.of(input("linh.tran", "GET", "/api/v0/groups", null))
        )
            .path("results")
            .path(0);

        // Assert
        assertThat(result.path("draftReach").asString()).isEqualTo(reach);
        assertThat(result.path("current").path("allowed").asBoolean()).isFalse();
        assertThat(result.path("withDraft").path("allowed").asBoolean()).isEqualTo(allowed);
    }

    /**
     * Verifies a draft can be tested for a user who does not exist yet.
     *
     * Given: a stored user with a direct Role and a Group that inherits another Group, and a made-up user of the same
     * username with the same Role and Group, each tested in one run against a policy that reads the principal.
     * Expect: both get the same decisions, Statements and paths, the conditions see the made-up id, a made-up user
     * without grants in the same run gets nothing, and no User is stored.
     */
    @Tag("testcase:ACCESS-TC-0058:abg3IBFa")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @DisplayName("treats a made-up user like a stored one with the same access")
    void shouldDecideLikeStoredUserWhenUserIsMadeUp() {
        // Arrange
        UUID allow = this.statement("allow-groups", "allow", "GET", "/api/v0/groups", "return true;");
        UUID child = this.role("Child", Set.of());
        UUID parent = this.role("Parent", Set.of(child));
        this.api().roles().replaceStatements(child, List.of(allow));
        UUID inner = this.group("Inner", Set.of(), Set.of(parent));
        UUID outer = this.group("Outer", Set.of(inner), Set.of());
        UUID stored = this.user("minh.pham", Set.of(parent), Set.of(outer));
        UUID madeUp = UUID.randomUUID();
        Integer users = this.jdbc.queryForObject("select count(*) from users", Integer.class);

        // Act
        JsonNode results = this.run(
            draft(
                "deny",
                "request",
                "GET",
                "/api/v0/groups",
                "return principal.id == \"" + madeUp + "\" || principal.username == \"nobody\";",
                List.of(child)
            ),
            List.of(
                input("minh.pham", "GET", "/api/v0/groups", null),
                madeUp("minh.pham", madeUp, List.of("role-Parent"), List.of("group-Outer")),
                madeUp("minh.pham", madeUp, List.of(), List.of())
            )
        ).path("results");

        // Assert
        JsonNode real = results.path(0);
        JsonNode assumed = results.path(1);
        JsonNode bare = results.path(2);
        assertThat(real.path("principal").path("id").asString()).isEqualTo(stored.toString());
        assertThat(real.path("withDraft").path("allowed").asBoolean()).isTrue();
        assertThat(assumed.path("problems")).isEmpty();
        assertThat(assumed.path("principal")).isEqualTo(json("{\"id\":\"" + madeUp + "\",\"username\":\"minh.pham\"}"));
        assertThat(assumed.path("current")).isEqualTo(real.path("current"));
        assertThat(assumed.path("withDraft").path("allowed").asBoolean()).isFalse();
        assertThat(evaluationOf(assumed, allow).path("sources")).hasSize(2);
        assertThat(paths(evaluationOf(assumed, allow))).containsExactlyInAnyOrderElementsOf(
            paths(evaluationOf(real, allow))
        );
        assertThat(bare.path("current").path("allowed").asBoolean()).isFalse();
        assertThat(bare.path("draftReach").asString()).isEqualTo("ROLE_NOT_HELD");
        assertThat(this.jdbc.queryForObject("select count(*) from users", Integer.class)).isEqualTo(users);
    }

    /**
     * Verifies a run with many inputs does not read the same data again for each of them.
     *
     * Given: an Object draft on Tickets, tested by one User with one input and with fifty different resources.
     * Expect: both runs send the same number of SQL statements, and every input gets its own decision.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @DisplayName("reads shared data once for all inputs of a run")
    void shouldKeepQueryCountWhenInputsShareUserAndOperation() {
        // Arrange
        this.ticketFields.create(OWNER, "severity", Map.of("en", "Severity"), TicketFieldType.ENUM);
        Map<String, Object> draft = draft(
            "deny",
            "object",
            "PATCH",
            "/api/v0/tickets/.*",
            "object.severity == \"high\"",
            List.of()
        );
        List<Map<String, Object>> inputs = IntStream.range(0, 50)
            .mapToObj(index ->
                input(
                    "system",
                    "PATCH",
                    "/api/v0/tickets/" + index,
                    Map.of("severity", index % 2 == 0 ? "high" : "low")
                )
            )
            .toList();
        this.run(draft, inputs);

        // Act
        this.statistics.clear();
        this.run(draft, inputs.subList(0, 1));
        long single = this.statistics.getPrepareStatementCount();
        this.statistics.clear();
        JsonNode results = this.run(draft, inputs).path("results");
        long many = this.statistics.getPrepareStatementCount();

        // Assert
        assertThat(single).isPositive();
        assertThat(many).isEqualTo(single);
        assertThat(results).hasSize(50);
        assertThat(results.path(48).path("withDraft").path("allowed").asBoolean()).isFalse();
        assertThat(results.path(49).path("withDraft").path("allowed").asBoolean()).isTrue();
    }

    /**
     * Verifies one request reads the Ticket Field registry once, however many Statements and operations need it.
     *
     * Given: one registered Field, and later a second one.
     * Expect: listing operations, running and creating each load the registry once, and the request after a new Field
     * is registered already knows it.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @DisplayName("reads the ticket field registry once per request")
    void shouldReadFieldRegistryOnceWhenHandlingOneRequest() {
        // Arrange
        String operations = OPERATIONS;
        this.ticketFields.create(OWNER, "severity", Map.of("en", "Severity"), TicketFieldType.ENUM);
        Map<String, Object> draft = draft(
            "deny",
            "object",
            "GET",
            "/api/v0/tickets",
            "object.severity == null",
            List.of()
        );
        List<Map<String, Object>> inputs = List.of(input("system", "GET", "/api/v0/tickets", Map.of()));
        this.api().get(operations);

        // Act
        long listing = this.fieldsLoadedBy(() -> this.api().get(operations));
        long running = this.fieldsLoadedBy(() -> this.run(draft, inputs));
        long creating = this.fieldsLoadedBy(() ->
            this.api().postJson("/api/v0/statement-playground/statements", creation("read-once", List.of()))
        );
        this.ticketFields.create(OWNER, "impact", Map.of("en", "Impact"), TicketFieldType.STRING);
        JsonNode afterwards = json(this.api().get(operations)).path("data").path("operations");

        // Assert
        assertThat(List.of(listing, running, creating)).containsExactly(1L, 1L, 1L);
        assertThat(attribute(afterwards, "GET", "/api/v0/tickets", "impact").isMissingNode()).isFalse();
    }

    /// Counts registry rows; with one registered Field, that is the number of times the registry was read.
    private long fieldsLoadedBy(Runnable request) {
        this.statistics.clear();
        request.run();
        return this.statistics
            .getEntityStatistics("io.taskmigo.ticket.persistence.TicketFieldIdentityEntity")
            .getLoadCount();
    }

    /**
     * Verifies inputs that cannot be decided are explained instead of being guessed.
     *
     * Given: inputs with an unknown or retired user, an unknown operation, an operation Statements do not govern, an
     * object the operation does not have, objects with an unknown, mistyped or missing mandatory attribute, and made-up
     * users with an unknown Role or Group.
     * Expect: each result has exactly one problem with its code and attribute, and no decision.
     */
    @Tag("testcase:ACCESS-TC-0059:j2Z2SOxa")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @DisplayName("explains inputs that cannot be decided")
    void shouldExplainProblemWhenInputCannotBeDecided() {
        // Arrange
        this.api()
            .users()
            .delete(this.user("retired", Set.of(), Set.of()));
        this.grantToSystem("deny", "object.status == \"LOCKED\"");
        String tickets = "/api/v0/tickets";

        // Act
        JsonNode results = this.run(
            null,
            List.of(
                input("nobody", "GET", tickets, null),
                input("retired", "GET", tickets, null),
                input("system", "GET", "/api/v0/missing", null),
                input("system", "GET", "/api/v0/me/settings", null),
                input("system", "GET", "/api/v0/ticket-fields", Map.of("title", "A")),
                input("system", "GET", tickets, Map.of("status", "OPEN", "missing", 1)),
                input("system", "GET", tickets, Map.of("status", 7)),
                input("system", "GET", tickets, Map.of("title", "A")),
                madeUp("new", UUID.randomUUID(), List.of("system-operator", "no-role"), List.of()),
                madeUp("new", UUID.randomUUID(), List.of("system-operator"), List.of("no-group"))
            )
        ).path("results");

        // Assert
        List<String> problems = new ArrayList<>();
        for (JsonNode result : results) {
            assertThat(result.path("current").isNull()).isTrue();
            assertThat(result.path("problems")).hasSize(1);
            JsonNode problem = result.path("problems").path(0);
            problems.add(problem.path("code").asString() + " " + problem.path("attribute").asString(""));
        }
        assertThat(problems).containsExactly(
            "USER_NOT_FOUND ",
            "USER_NOT_ACTIVE ",
            "OPERATION_NOT_FOUND ",
            "OPERATION_NOT_GOVERNED ",
            "OBJECT_NOT_SUPPORTED ",
            "ATTRIBUTE_UNKNOWN missing",
            "ATTRIBUTE_TYPE status",
            "ATTRIBUTE_REQUIRED status",
            "ROLE_NOT_FOUND no-role",
            "GROUP_NOT_FOUND no-group"
        );
    }

    /**
     * Verifies a broken draft is reported while the current access is still shown.
     *
     * Given: a draft with a syntax error and an input the current Statements allow.
     * Expect: the run reports the error with its position, the current decision, and no decision with the draft.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @DisplayName("reports a broken draft next to the current decision")
    void shouldReportDraftErrorWhenDraftCannotBeCreated() {
        // Act
        JsonNode run = this.run(
            draft("deny", "request", "GET", "/api/v0/groups", "return request.method == ;", List.of()),
            List.of(input("system", "GET", "/api/v0/groups", null))
        );

        // Assert
        assertThat(run.path("draftError").asString()).contains("line 1, column 26");
        assertThat(run.path("results").path(0).path("current").path("allowed").asBoolean()).isTrue();
        assertThat(run.path("results").path(0).path("withDraft").isNull()).isTrue();
    }

    /**
     * Verifies the playground answers a request with an unknown Role or Group like the real API.
     *
     * Given: a stored and a made-up user with an Allow for creating Groups and a Deny that asks for the Roles of the
     * ids in the body, which do not exist.
     * Expect: both are refused as the real request is, and the Deny is shown as failed.
     */
    @Tag("testcase:ACCESS-TC-0293:Vy4ckTTy")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @DisplayName("[#739] shows the rule that fails for an unknown role or group")
    void shouldReportFailureWhenBodyHasUnknownIds() {
        // Arrange
        String groups = "/api/v0/groups";
        UUID allow = this.statement("allow-creation", "allow", "POST", groups, "return true;");
        UUID roleRule = this.statement(
            "deny-role",
            "deny",
            "POST",
            groups,
            "return \"secret\" in rolesOfRoles(request.body.roleIds);"
        );
        UUID groupRule = this.statement(
            "deny-group",
            "deny",
            "POST",
            groups,
            "return \"secret\" in rolesOfGroups(request.body.groupIds);"
        );
        UUID role = this.role("Guarded", Set.of());
        this.api()
            .roles()
            .replaceStatements(role, List.of(allow, roleRule, groupRule));
        this.user("minh.pham", Set.of(role), Set.of());

        for (Map.Entry<String, UUID> list : Map.of("roleIds", roleRule, "groupIds", groupRule).entrySet()) {
            Map<String, Object> stored = input("minh.pham", "POST", groups, null);
            stored.put("body", Map.of(list.getKey(), List.of(UUID.randomUUID())));
            Map<String, Object> madeUp = new LinkedHashMap<>(stored);
            madeUp.put(
                "assumed",
                Map.of("id", UUID.randomUUID(), "roles", List.of("role-Guarded"), "groups", List.of())
            );

            // Act
            JsonNode results = this.run(null, List.of(stored, madeUp)).path("results");

            // Assert
            assertThat(results).hasSize(2);
            for (JsonNode result : results) {
                assertThat(result.path("problems")).isEmpty();
                assertThat(result.path("current").path("allowed").asBoolean(true)).isFalse();
                assertThat(evaluationOf(result, list.getValue()).path("outcome").asString()).isEqualTo("FAILS");
                assertThat(evaluationOf(result, list.getValue()).path("decidesCurrent").asBoolean()).isTrue();
            }
        }
    }

    /**
     * Verifies a draft that names a list which the action does not accept is reported and never stored.
     *
     * Given: a draft Deny for creating Groups that misspells the list of Roles.
     * Expect: a run gives the misspelled name and the current decision; creating is refused, stores nothing and leaves
     * the chosen Role as it was.
     */
    @Tag("testcase:ACCESS-TC-0294:e6nXB0w3")
    @Tag("testcase:ACCESS-TC-0295:uNDBHDDQ")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @Tag("requirement:AUTHORIZATION-FR-0011")
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("[#739] rejects a draft that misspells a list of the body")
    void shouldRejectDraftWhenListIsMisspelled() {
        // Arrange
        UUID role = this.role("Lead", Set.of());
        Map<String, Object> draft = draft(
            "deny",
            "request",
            "POST",
            "/api/v0/groups",
            "return \"secret\" in rolesOfRoles(request.body.roleId);",
            List.of(role)
        );

        // Act
        JsonNode run = this.run(draft, List.of(input("system", "POST", "/api/v0/groups", null)));

        // Assert
        assertThat(run.path("draftError").asString()).contains("request.body.roleId", "line 1");
        assertThat(run.path("results").path(0).path("current").path("allowed").asBoolean()).isTrue();
        assertThat(run.path("results").path(0).path("withDraft").isNull()).isTrue();
        assertThatThrownBy(() ->
            this.api().postJson(
                "/api/v0/statement-playground/statements",
                JSON.writeValueAsString(Map.of("code", "misspelled", "statement", draft))
            )
        )
            .isInstanceOf(HttpClientErrorException.BadRequest.class)
            .hasMessageContaining("request.body.roleId");
        assertThat(
            this.jdbc.queryForObject("select count(*) from statements where code = 'misspelled'", Integer.class)
        ).isZero();
        assertThat(
            this.jdbc.queryForObject("select count(*) from role_statements where role_id = ?", Integer.class, role)
        ).isZero();
    }

    /**
     * Verifies creating from the playground adds the Statement to Roles without replacing what they have.
     *
     * Given: a Role that already has a Statement.
     * Expect: the Role has both Statements; when one chosen Role does not exist, nothing is stored.
     */
    @Tag("testcase:ACCESS-TC-0062:UjnR3vpi")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0011")
    @Tag("requirement:AUTHORIZATION-AC-0014")
    @DisplayName("creates a statement and adds it to roles")
    void shouldAddStatementToRolesWhenCreatedFromPlayground() {
        // Arrange
        String path = "/api/v0/statement-playground/statements";
        UUID existing = this.statement("existing", "allow", "GET", "/api/v0/users", "return true;");
        UUID role = this.role("Lead", Set.of());
        this.api().roles().replaceStatements(role, List.of(existing));

        // Act
        String created = this.api().postJsonResponse(path, creation("from-playground", List.of(role)));

        // Assert
        UUID id = UUID.fromString(json(created).path("data").path("id").asString());
        assertThat(
            this.jdbc.queryForList("select statement_id from role_statements where role_id = ?", UUID.class, role)
        ).containsExactlyInAnyOrder(existing, id);
        assertThatThrownBy(() ->
            this.api().postJson(path, creation("not-stored", List.of(role, UUID.randomUUID())))
        ).isInstanceOf(HttpClientErrorException.class);
        assertThat(
            this.jdbc.queryForObject("select count(*) from statements where code = 'not-stored'", Integer.class)
        ).isZero();
    }

    /**
     * Verifies the editor learns every governed operation with the attributes a Statement can read.
     *
     * Given: a registered ENUM Ticket Field.
     * Expect: the Ticket list exposes built-in and custom attributes with types, User status lists its values, and an
     * operation without objects has no attributes.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @DisplayName("lists governed operations and their attributes")
    void shouldListGovernedOperationsWhenEditorAsks() {
        // Arrange
        this.ticketFields.create(OWNER, "severity", Map.of("en", "Severity"), TicketFieldType.ENUM);

        // Act
        JsonNode operations = json(this.api().get(OPERATIONS)).path("data").path("operations");

        // Assert
        assertThat(attribute(operations, "GET", "/api/v0/tickets", "createdBy").path("valueType").asString()).isEqualTo(
            "UUID"
        );
        JsonNode severity = attribute(operations, "PATCH", "/api/v0/tickets/{ticketId}", "severity");
        assertThat(severity.path("valueType").asString()).isEqualTo("ENUM");
        assertThat(severity.path("nullable").asBoolean()).isTrue();
        assertThat(attribute(operations, "GET", "/api/v0/users", "status").path("values").toString()).contains(
            "ACTIVE",
            "RETAINED"
        );
        assertThat(operation(operations, "POST", "/api/v0/roles").path("attributes")).isEmpty();
        assertThat(operation(operations, "GET", "/api/v0/me/settings").isMissingNode()).isTrue();
        assertThat(operation(operations, "GET", "/api/v0/me/settings/time-zones").isMissingNode()).isTrue();
    }

    private static JsonNode operation(JsonNode operations, String method, String path) {
        for (JsonNode operation : operations) {
            if (operation.path("method").asString().equals(method) && operation.path("path").asString().equals(path)) {
                return operation;
            }
        }
        return JSON.missingNode();
    }

    private static JsonNode attribute(JsonNode operations, String method, String path, String name) {
        for (JsonNode attribute : operation(operations, method, path).path("attributes")) {
            if (attribute.path("path").asString().equals(name)) {
                return attribute;
            }
        }
        return JSON.missingNode();
    }

    private static List<String> paths(JsonNode statement) {
        List<String> paths = new ArrayList<>();
        for (JsonNode source : statement.path("sources")) {
            List<String> groups = new ArrayList<>();
            source.path("groups").forEach(group -> groups.add(group.path("name").asString()));
            paths.add(
                source.path("role").path("name").asString() +
                    " < " +
                    source.path("inheritedBy").path("name").asString() +
                    " < " +
                    groups
            );
        }
        return paths;
    }

    private JsonNode run(@Nullable Map<String, Object> draft, List<Map<String, Object>> inputs) {
        Map<String, @Nullable Object> request = new LinkedHashMap<>();
        request.put("draft", draft);
        request.put("inputs", inputs);
        return json(this.api().postJsonResponse(RUNS, JSON.writeValueAsString(request))).path("data");
    }

    private static Map<String, Object> draft(
        String effect,
        String scope,
        String method,
        String path,
        String policy,
        List<UUID> roleIds
    ) {
        Map<String, Object> appliesTo = path.startsWith("/api/v0/tickets")
            ? Map.of("kind", "organization", "organizationId", OWNER.organizationId())
            : Map.of("kind", "instance");
        return Map.of(
            "appliesTo",
            appliesTo,
            "effect",
            effect,
            "scope",
            scope,
            "method",
            method,
            "path",
            path,
            "policy",
            policy,
            "roleIds",
            roleIds
        );
    }

    private static String creation(String code, List<UUID> roleIds) {
        return JSON.writeValueAsString(
            Map.of(
                "code",
                code,
                "statement",
                draft("deny", "object", "GET", "/api/v0/tickets", "object.status == \"LOCKED\"", roleIds)
            )
        );
    }

    private static Map<String, Object> input(String user, String method, String path, @Nullable Map<String, ?> object) {
        Map<String, Object> input = new LinkedHashMap<>(Map.of("user", user, "method", method, "path", path));
        if (object != null) {
            input.put("object", object);
        }
        return input;
    }

    private static Map<String, Object> madeUp(String username, UUID id, List<String> roles, List<String> groups) {
        Map<String, Object> input = input(username, "GET", "/api/v0/groups", null);
        input.put("assumed", Map.of("id", id, "roles", roles, "groups", groups));
        return input;
    }

    private static JsonNode evaluationOf(JsonNode result, UUID id) {
        for (JsonNode statement : result.path("statements")) {
            if (statement.path("statementId").asString("").equals(id.toString())) {
                return statement;
            }
        }
        return JSON.missingNode();
    }

    /// Returns every visible Ticket with the attributes Object Statements read.
    private List<Map<String, @Nullable Object>> listed(UUID typeId) {
        List<Map<String, @Nullable Object>> objects = new ArrayList<>();
        for (JsonNode ticket : json(this.api().get("/api/v0/tickets?ticketTypeId=" + typeId)).path("data")) {
            Map<String, @Nullable Object> object = new LinkedHashMap<>();
            for (String name : List.of(
                "id",
                "ticketTypeId",
                "title",
                "status",
                "createdBy",
                "createdAt",
                "updatedAt"
            )) {
                object.put(name, ticket.path(name).asString());
            }
            ticket
                .path("customFields")
                .properties()
                .forEach(field -> object.put(field.getKey(), JSON.treeToValue(field.getValue(), Object.class)));
            objects.add(object);
        }
        return objects;
    }

    private UUID ticketTypeWithEveryFieldType() {
        Map<String, Object> options = Map.of(
            "options",
            List.of(
                Map.of("key", "high", "labels", Map.of("en", "High")),
                Map.of("key", "api", "labels", Map.of("en", "API")),
                Map.of("key", "web", "labels", Map.of("en", "Web"))
            )
        );
        Map<String, Object> multiple = new LinkedHashMap<>(options);
        multiple.put("multiple", true);
        return this.ticketTypes
            .create(
                OWNER,
                "every-field",
                "Every field",
                List.of(
                    this.field("score", TicketFieldType.NUMBER, Map.of()),
                    this.field("severity", TicketFieldType.ENUM, options),
                    this.field("tags", TicketFieldType.ENUM, multiple),
                    this.field("due", TicketFieldType.DATE, Map.of()),
                    this.field("resolvedAt", TicketFieldType.DATETIME, Map.of()),
                    this.field("flag", TicketFieldType.BOOLEAN, Map.of()),
                    this.field("note", TicketFieldType.STRING, Map.of())
                )
            )
            .id();
    }

    private TicketFieldSpec field(String key, TicketFieldType type, Map<String, Object> constraints) {
        return new TicketFieldSpec(
            this.ticketFields.create(OWNER, key, Map.of("en", key), type).id(),
            null,
            false,
            constraints
        );
    }

    private void seedTicket(UUID typeId, String title, Map<String, ?> customFields) {
        AuditContexts.call(
            AuditContext.system("test", AuditExecutor.test("web-test"), AuditCause.job("seed-ticket")),
            () -> this.tickets.create(OWNER, typeId, title, "OPEN", customFields, this.systemUserId(), null)
        );
    }

    private void grantToSystem(String effect, String policy) {
        UUID id = this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    effect + "-" + UUID.randomUUID(),
                    null,
                    effect,
                    "object",
                    new StatementTarget(new StatementApiTarget("GET", "/api/v0/tickets")),
                    policy
                ).inOrganization(OWNER.organizationId().toString())
            );
        DirectStatements.replace(this.grants, this.systemUserId(), List.of(id));
    }

    /// Removes one Statement from System Operator and every direct Statement from the system User.
    private void revoke(String code) {
        this.jdbc.update(
            """
            delete from role_statements
            where role_id = (select id from roles where code = 'system-operator')
                and statement_id = (select id from statements where code = ?)
            """,
            code
        );
        DirectStatements.replace(this.grants, this.systemUserId(), List.of());
    }

    private UUID systemUserId() {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );
    }

    private UUID statement(String code, String effect, String method, String path, String policy) {
        return this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    code,
                    null,
                    effect,
                    "request",
                    new StatementTarget(new StatementApiTarget(method, path)),
                    policy
                )
            );
    }

    private UUID role(String name, Set<UUID> children) {
        return this.api()
            .roles()
            .create(new CreateRoleRequest("role-" + name, name, null, children));
    }

    private UUID group(String name, Set<UUID> children, Set<UUID> roles) {
        return this.api()
            .groups()
            .create(new CreateGroupRequest("group-" + name, name, null, children, roles));
    }

    private UUID user(String username, Set<UUID> roles, Set<UUID> groups) {
        return this.api()
            .users()
            .create(new CreateUserRequest(username, Set.of(username + "@example.com"), "Test", "User", roles, groups));
    }

    private static JsonNode json(String body) {
        return JSON.readTree(body);
    }
}
