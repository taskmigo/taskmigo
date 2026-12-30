package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationContext;
import tools.jackson.databind.JsonNode;

/// Chooses where Statements of the Instance count, and decides requests in every kind of access scope.
@Tag("feature/access")
@Tag("feature/organizations")
class StatementApplicabilityIntegrationTest extends AccessScopeTestSupport {

    private static final String ROLES = "/api/v0/roles";
    private static final String RUNS = "/api/v0/statement-playground/runs";

    StatementApplicabilityIntegrationTest(ApplicationContext context) {
        super(context);
    }

    /// Given: a person of the Instance who has a Request Allow, an Object Allow and Denies that all count in one chosen
    /// place.
    /// Expect: the Allow gives access exactly there, the Object Deny hides exactly there, and the Request Deny refuses
    /// exactly there. Somebody who does not have the Statements gets nothing from them.
    @Tag("testcase:ACCESS-TC-0139:GyWu45NW")
    @Tag("testcase:ACCESS-TC-0142:JwOdX5w5")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0032")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @DisplayName("counts a statement exactly where it applies")
    void shouldCountStatementOnlyWhereItApplies() {
        List<Place> places = List.of(
            this.instance,
            this.organization,
            this.otherOrganization,
            this.project,
            this.otherProject
        );
        UUID everywhereReader = this.holder(
            applying(request(unique("call"), "allow", "GET", ROLES), "everywhere"),
            applying(object(unique("see"), "allow", "GET", ROLES, "true"), "everywhere")
        );
        UUID outsider = this.person();

        for (Choice choice : this.choices()) {
            // Arrange
            UUID allowed = this.holder(
                applying(request(unique("call"), "allow", "GET", ROLES), choice.kind(), choice.named()),
                applying(object(unique("see"), "allow", "GET", ROLES, "true"), choice.kind(), choice.named())
            );
            UUID refused = this.holder(
                everywhereReader,
                applying(request(unique("no-call"), "deny", "GET", ROLES), choice.kind(), choice.named())
            );
            UUID hidden = this.holder(
                everywhereReader,
                applying(object(unique("no-see"), "deny", "GET", ROLES, "true"), choice.kind(), choice.named())
            );

            for (Place place : places) {
                boolean applies = choice.places().contains(place);

                // Act
                Answer allow = this.get(allowed, place.at("roles"));
                Answer deny = this.get(refused, place.at("roles"));
                Answer hide = this.get(hidden, place.at("roles"));

                // Assert
                String where = choice.kind() + " in " + place.scope();
                assertThat(allow.status())
                    .as(where)
                    .isEqualTo(applies ? 200 : 403);
                assertThat(deny.status())
                    .as(where)
                    .isEqualTo(applies ? 403 : 200);
                assertThat(hide.status()).as(where).isEqualTo(200);
                assertThat(hide.codes().isEmpty()).as(where).isEqualTo(applies);
                assertThat(
                    hide.json().path("meta").path("pagination").path("offset").path("totalItems").asInt() == 0
                ).isEqualTo(applies);
                assertThat(this.get(outsider, place.at("roles")).status()).isEqualTo(403);
            }
        }
    }

    /// Given: an Allow of the Organization with a Deny of the Instance, and the other way round.
    /// Expect: the Deny wins both times, also over a System Operator.
    @Tag("testcase:ACCESS-TC-0143:Tcmh8-xo")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0022")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @DisplayName("lets a deny win across owners")
    void shouldRefuseWhenDenyOfOtherOwnerApplies() {
        // Arrange
        UUID call = this.create(
            this.operator,
            this.organization,
            "statements",
            request("read_roles", "allow", "GET", ROLES)
        );
        UUID deny = this.create(
            this.operator,
            this.organization,
            "statements",
            request("read_roles_not", "deny", "GET", ROLES)
        );
        UUID reader = this.role(this.organization, "reader", call);
        UUID limited = this.role(this.organization, "limited", deny);
        UUID deniedByInstance = this.holder(
            applying(request(unique("deny"), "deny", "GET", ROLES), "every_organization")
        );
        this.grantRole(deniedByInstance, reader);
        this.grantRole(this.operator, limited);

        // Act + Assert
        assertThat(this.get(deniedByInstance, this.organization.at("roles")).status()).isEqualTo(403);
        assertThat(this.get(this.operator, this.organization.at("roles")).status()).isEqualTo(403);
        assertThat(this.get(this.operator, this.otherOrganization.at("roles")).status()).isEqualTo(200);
    }

    /// Given: conditions that ask for the Roles of the person, owned by the Instance and by an Organization, and Roles
    /// with one code in both.
    /// Expect: each condition sees only the Roles of the owner of its Statement.
    @Tag("testcase:ACCESS-TC-0146:2ztx-Ib1")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0035")
    @DisplayName("lets a condition see the roles of the owner of its statement")
    void shouldSeeRolesOfOwnerWhenConditionAsksForRoles() {
        // Arrange
        String policy = "return \"asked-role\" in rolesOfUsers([principal.id]);";
        Map<String, Object> asks = statement(unique("asks"), "allow", "request", "GET", ROLES, policy);
        UUID ofInstance = this.create(this.operator, this.instance, "statements", applying(asks, "everywhere"));
        UUID ofOrganization = this.create(this.operator, this.organization, "statements", asks);
        UUID askedInInstance = this.role(this.instance, "asked-role");
        UUID askedInOrganization = this.role(this.organization, "asked-role");
        UUID carrier = this.create(this.operator, this.instance, "roles", named("carrier"));
        assertThat(this.setStatements(this.operator, this.instance, carrier, ofInstance).status()).isEqualTo(200);
        UUID carrierThere = this.role(this.organization, "carrier", ofOrganization);

        UUID onlyThere = this.person(carrier);
        this.grantRole(onlyThere, askedInOrganization);
        UUID onlyInstance = this.person(askedInInstance);
        this.grantRole(onlyInstance, carrierThere);
        UUID both = this.person(carrier, askedInInstance);
        UUID bothThere = this.person();
        this.grantRole(bothThere, carrierThere, askedInOrganization);

        // Act + Assert
        assertThat(this.get(onlyThere, this.organization.at("roles")).status()).isEqualTo(403);
        assertThat(this.get(onlyInstance, this.organization.at("roles")).status()).isEqualTo(403);
        assertThat(this.get(both, this.organization.at("roles")).status()).isEqualTo(200);
        assertThat(this.get(bothThere, this.organization.at("roles")).status()).isEqualTo(200);
    }

    /// Given: Denies of the Instance that count everywhere and ask for the Roles that a request in an Organization brings
    /// by a Role or a Group.
    /// Expect: a Role or Group of that Organization is known and passes. One of another Organization is refused exactly
    /// like one that does not exist, so the answer does not tell that it exists.
    @Tag("testcase:ACCESS-TC-0298:BTb4Tt0t")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @Tag("requirement:AUTHORIZATION-BR-0031")
    @DisplayName("[#739] knows the roles and groups of the request but not those of a third scope")
    void shouldRefuseWhenRoleOrGroupIsOfThirdScope() {
        // Arrange
        String path = "/api/v0/groups/[^/]+";
        UUID byRole = this.everywhere(path, "return \"asked-role\" in rolesOfRoles(request.body.roleIds);");
        UUID byGroup = this.everywhere(path, "return \"asked-role\" in rolesOfGroups(request.body.groupIds);");
        UUID carrier = this.create(this.operator, this.instance, "roles", named("carrier"));
        assertThat(this.setStatements(this.operator, this.instance, carrier, byRole, byGroup).status()).isEqualTo(200);
        UUID manager = this.person(carrier, this.installed.role("system-operator"));
        String target = this.organization.at("groups/" + this.group(this.organization, unique("parent")));
        Map<String, List<UUID>> ids = Map.of(
            "roleIds",
            List.of(this.role(this.organization, unique("own")), this.role(this.otherOrganization, unique("foreign"))),
            "groupIds",
            List.of(this.group(this.organization, unique("own")), this.group(this.otherOrganization, unique("foreign")))
        );

        ids.forEach((list, ownAndForeign) -> {
            // Act
            Answer known = this.call(manager, "PATCH", target, Map.of(list, List.of(ownAndForeign.getFirst())));
            Answer third = this.call(manager, "PATCH", target, Map.of(list, List.of(ownAndForeign.getLast())));
            Answer unknown = this.call(manager, "PATCH", target, Map.of(list, List.of(UUID.randomUUID())));

            // Assert
            assertThat(known.status()).as(list).isEqualTo(200);
            assertThat(third.status()).as(list).isEqualTo(403);
            assertThat(unknown.status()).as(list).isEqualTo(403);
            assertThat(third.json().path("error")).isEqualTo(unknown.json().path("error"));
        });
    }

    /// Given: a Deny that counts everywhere for each list of the request that gives grants in an Organization.
    /// Expect: the request with the denied entry is refused, and the one with an empty list is not.
    @Tag("testcase:ACCESS-TC-0290:7Vv8SFqC")
    @ParameterizedTest
    @ValueSource(strings = { "roleIds", "groupIds" })
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("lets a statement judge the lists of a grant")
    void shouldDecideGrantWhenStatementNamesList(String list) {
        // Arrange
        UUID entry = list.equals("roleIds")
            ? this.role(this.organization, unique("given"))
            : this.group(this.organization, unique("given"));
        String policy = "return request.body.%s != null && \"%s\" in request.body.%s;".formatted(list, entry, list);
        UUID deny = this.everywhere("/api/v0/grants/users/[^/]+", policy);
        UUID carrier = this.create(this.operator, this.instance, "roles", named("carrier"));
        assertThat(this.setStatements(this.operator, this.instance, carrier, deny).status()).isEqualTo(200);
        UUID manager = this.person(carrier, this.installed.role("system-operator"));
        String target = this.organization.at("grants/users/" + this.person());

        // Act
        Answer refused = this.call(manager, "PATCH", target, Map.of(list, List.of(entry)));
        Answer accepted = this.call(manager, "PATCH", target, Map.of(list, List.of()));

        // Assert
        assertThat(refused.status()).isEqualTo(403);
        assertThat(accepted.status()).isEqualTo(200);
    }

    private UUID everywhere(String path, String policy) {
        return this.create(
            this.operator,
            this.instance,
            "statements",
            applying(statement(unique("asks"), "deny", "request", "PATCH", path, policy), "everywhere")
        );
    }

    /// Given: every choice, and none.
    /// Expect: it is read back as chosen; without a choice the Statement counts where it is owned.
    @Tag("testcase:ACCESS-TC-0141:PKVJtSc2")
    @Tag("testcase:ACCESS-TC-0155:RQ6MxHZW")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0020")
    @Tag("requirement:AUTHORIZATION-BR-0032")
    @DisplayName("stores and reads back each choice")
    void shouldReadBackChoiceWhenStatementIsCreated() {
        for (Choice choice : this.choices()) {
            UUID id = this.create(
                this.operator,
                this.instance,
                "statements",
                applying(request(unique("choice"), "allow", "GET", ROLES), choice.kind(), choice.named())
            );

            JsonNode stored = this.stored(this.instance, id);
            assertThat(stored.path("kind").asString()).isEqualToIgnoringCase(choice.kind());
            for (Place named : choice.named()) {
                assertThat(stored.toString()).contains(named.id().toString());
            }
            assertThat(
                stored.path("organizationId").isNull() || stored.path("organizationId").isMissingNode()
            ).isEqualTo(choice.named().length == 0);
        }
        for (Place place : List.of(this.instance, this.organization, this.project)) {
            UUID id = this.create(
                place.administrator(),
                place,
                "statements",
                request(unique("default"), "allow", "GET", ROLES)
            );
            assertThat(this.stored(place, id).path("kind").asString()).isEqualTo(place.scope().type().name());
        }
    }

    /// Given: choices that an Organization or a Project cannot make, and choices that name nothing or too much.
    /// Expect: each is refused, also for a System Operator, without telling what exists, and nothing is stored.
    @Tag("testcase:ACCESS-TC-0155:RQ6MxHZW")
    @Tag("testcase:ACCESS-TC-0157:NpfGP5Wn")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0020")
    @DisplayName("refuses choices that are not possible")
    void shouldRefuseChoiceWhenItIsNotPossible() {
        // Arrange
        Map<String, Object> statement = request("never_stored", "allow", "GET", ROLES);
        List<@Nullable String> before = this.stored();

        for (Place place : List.of(this.organization, this.project)) {
            List<String> answers = new ArrayList<>();
            for (Choice choice : this.choices()) {
                if (choice.places().equals(Set.of(place))) {
                    continue;
                }
                Map<String, Object> body = applying(statement, choice.kind(), choice.named());

                // Act
                Answer refused = this.call(place.administrator(), "POST", place.at("statements"), body);
                Answer operator = this.call(this.operator, "POST", place.at("statements"), body);

                // Assert
                assertThat(List.of(refused.status(), operator.status())).as(choice.kind()).containsOnly(400);
                answers.add(refused.json().path("error").toString());
            }
            Map<String, Object> unknown = new LinkedHashMap<>(statement);
            unknown.put("appliesTo", Map.of("kind", "organization", "organizationId", UUID.randomUUID()));
            answers.add(
                this.call(place.administrator(), "POST", place.at("statements"), unknown)
                    .json()
                    .path("error")
                    .toString()
            );
            assertThat(answers).containsOnly(answers.getFirst());
        }

        for (Map<String, Object> appliesTo : List.<Map<String, Object>>of(
            Map.of("kind", "organization"),
            Map.of("kind", "organization", "organizationId", UUID.randomUUID()),
            Map.of("kind", "project", "projectId", this.project.id()),
            Map.of("kind", "project", "organizationId", this.otherOrganization.id(), "projectId", this.project.id()),
            Map.of("kind", "everywhere", "organizationId", this.organization.id()),
            Map.of("kind", "EVERYWHERE"),
            Map.of()
        )) {
            Map<String, Object> body = new LinkedHashMap<>(statement);
            body.put("appliesTo", appliesTo);
            assertThat(this.call(this.operator, "POST", "/api/v0/statements", body).status())
                .as(appliesTo.toString())
                .isIn(400, 422);
        }
        assertThat(this.stored()).isEqualTo(before);
    }

    /// Given: a draft for every Organization, and inputs in the Instance, an Organization and a Project.
    /// Expect: the playground decides like the real request, before and after the draft is stored.
    @Tag("testcase:ACCESS-TC-0158:AuspE97R")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0020")
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @DisplayName("tests a draft where it applies")
    void shouldPredictDecisionWhenDraftAppliesElsewhere() {
        // Arrange
        UUID role = this.create(this.operator, this.instance, "roles", named("tested-role"));
        UUID person = this.person(role);
        UUID deny = this.create(
            this.operator,
            this.otherOrganization,
            "statements",
            request("read_roles_not", "deny", "GET", ROLES)
        );
        UUID limited = this.role(this.otherOrganization, "limited", deny);
        assertThat(this.grant(this.operator, this.otherOrganization, person, limited).status()).isEqualTo(200);
        List<Place> places = List.of(this.instance, this.organization, this.otherOrganization, this.project);
        Map<String, Object> draft = Map.of(
            "effect",
            "allow",
            "scope",
            "request",
            "method",
            "GET",
            "path",
            ROLES,
            "policy",
            "return true;",
            "roleIds",
            List.of(role),
            "appliesTo",
            Map.of("kind", "every_organization")
        );
        List<Map<String, Object>> inputs = places
            .stream()
            .map(place -> this.input(person, place))
            .toList();

        // Act
        Answer run = this.call(this.operator, "POST", RUNS, Map.of("draft", draft, "inputs", inputs));

        // Assert
        assertThat(run.status()).as(run.json().toString()).isEqualTo(200);
        assertThat(run.data().path("draftError").isNull()).isTrue();
        List<Boolean> predicted = run
            .data()
            .path("results")
            .valueStream()
            .map(result -> result.path("withDraft").path("allowed").asBoolean())
            .toList();
        assertThat(predicted).containsExactly(false, true, false, false);
        assertThat(
            run
                .data()
                .path("results")
                .valueStream()
                .map(result -> result.path("draftReach").asString())
                .toList()
        ).containsExactly("OTHER_ACCESS_SCOPE", "EVALUATED", "EVALUATED", "OTHER_ACCESS_SCOPE");

        Answer stored = this.call(
            this.operator,
            "POST",
            "/api/v0/statement-playground/statements",
            Map.of("code", "from_the_draft", "statement", draft)
        );
        assertThat(stored.status()).as(stored.json().toString()).isEqualTo(201);
        assertThat(
            places
                .stream()
                .map(place -> this.get(person, place.at("roles")).status() == 200)
                .toList()
        ).isEqualTo(predicted);
    }

    /// Given: inputs that select an access scope that does not exist, or an operation that supports none.
    /// Expect: the playground says so instead of answering for the Instance.
    @Tag("testcase:ACCESS-TC-0158:AuspE97R")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0020")
    @DisplayName("reports a selection that a real request could not make")
    void shouldReportProblemWhenInputSelectsWrongScope() {
        Map<String, Object> unknown = new LinkedHashMap<>(this.input(this.operator, this.instance));
        unknown.put("organizationId", UUID.randomUUID());
        Map<String, Object> unsupported = new LinkedHashMap<>(this.input(this.operator, this.organization));
        unsupported.put("path", "/api/v0/users");

        Answer run = this.call(this.operator, "POST", RUNS, Map.of("inputs", List.of(unknown, unsupported)));

        assertThat(run.status()).as(run.json().toString()).isEqualTo(200);
        assertThat(run.data().path("results").valueStream().toList())
            .hasSize(2)
            .allSatisfy(result ->
                assertThat(result.path("problems").path(0).path("code").asString()).isEqualTo("ACCESS_SCOPE_REFUSED")
            );
    }

    /// Given: a draft of Delegation scope.
    /// Expect: it is refused with a reason, and creating it from the playground stores nothing.
    @Tag("testcase:ACCESS-TC-0159:KowfWZoh")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0020")
    @DisplayName("does not test a draft of delegation scope")
    void shouldRefuseDraftWhenScopeIsDelegation() {
        List<@Nullable String> before = this.stored();
        Map<String, Object> draft = Map.of(
            "effect",
            "allow",
            "scope",
            "delegation",
            "method",
            "*",
            "path",
            "/api/v0/.*",
            "policy",
            "return true;"
        );

        Answer run = this.call(
            this.operator,
            "POST",
            RUNS,
            Map.of("draft", draft, "inputs", List.of(this.input(this.operator, this.instance)))
        );
        Answer created = this.call(
            this.operator,
            "POST",
            "/api/v0/statement-playground/statements",
            Map.of("code", "never_stored", "statement", draft)
        );

        assertThat(List.of(run.status(), created.status())).containsOnly(422);
        assertThat(run.json().path("error").toString()).contains("delegation");
        assertThat(this.stored()).isEqualTo(before);
    }

    private List<Choice> choices() {
        return List.of(
            new Choice("instance", Set.of(this.instance)),
            new Choice("organization", Set.of(this.organization), this.organization),
            new Choice("project", Set.of(this.project), this.organization, this.project),
            new Choice("every_organization", Set.of(this.organization, this.otherOrganization)),
            new Choice("every_project", Set.of(this.project, this.otherProject)),
            new Choice(
                "everywhere",
                Set.of(this.instance, this.organization, this.otherOrganization, this.project, this.otherProject)
            )
        );
    }

    /// Creates somebody who has the Statements through a Role of the Instance.
    @SafeVarargs
    private UUID holder(Map<String, Object>... statements) {
        UUID role = this.create(this.operator, this.instance, "roles", named(unique("holder")));
        UUID[] ids = new UUID[statements.length];
        for (int index = 0; index < ids.length; index++) {
            ids[index] = this.create(this.operator, this.instance, "statements", statements[index]);
        }
        assertThat(this.setStatements(this.operator, this.instance, role, ids).status()).isEqualTo(200);
        return this.person(role);
    }

    /// Creates somebody who has the Roles of another person and one more Statement.
    private UUID holder(UUID other, Map<String, Object> statement) {
        UUID person = this.holder(statement);
        List<UUID> roles = this.jdbc
            .queryForList(
                "select role_id from subject_role_bindings where subject_id in (?, ?)",
                UUID.class,
                other,
                person
            )
            .stream()
            .map(Objects::requireNonNull)
            .toList();
        assertThat(
            this.call(this.operator, "PATCH", "/api/v0/users/" + person, Map.of("roleIds", roles)).status()
        ).isEqualTo(200);
        return person;
    }

    private void grantRole(UUID person, UUID... roles) {
        assertThat(this.grant(this.organization.administrator(), this.organization, person, roles).status()).isEqualTo(
            200
        );
    }

    /// Returns where a stored Statement applies, as the list shows it.
    private JsonNode stored(Place place, UUID id) {
        String filter = (place.query().isEmpty() ? "?" : "&") + "pageSize=100";
        return this.get(this.operator, place.at("statements") + filter)
            .data()
            .valueStream()
            .filter(statement -> statement.path("id").asString().equals(id.toString()))
            .findFirst()
            .orElseThrow()
            .path("appliesTo");
    }

    private Map<String, Object> input(UUID person, Place place) {
        Map<String, Object> input = new LinkedHashMap<>();
        input.put("user", this.username(person));
        input.put("method", "GET");
        input.put("path", ROLES);
        if (place == this.organization || place == this.otherOrganization) {
            input.put("organizationId", place.id());
        } else if (place == this.project) {
            input.put("organizationId", this.organization.id());
            input.put("projectId", place.id());
        }
        return input;
    }

    private static Map<String, Object> named(String code) {
        return Map.of("code", code, "displayName", code);
    }

    private record Choice(String kind, Set<Place> places, Place... named) {}
}
