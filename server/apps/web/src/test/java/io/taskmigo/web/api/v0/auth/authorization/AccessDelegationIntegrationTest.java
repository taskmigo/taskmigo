package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/// Gives access through every operation that can, with the Delegation Statements that the product installs.
@Tag("feature/access")
@Tag("feature/organizations")
@Tag("feature/tickets")
class AccessDelegationIntegrationTest extends AccessScopeTestSupport {

    private static final int REFUSED = 403;
    private static final String EVERYTHING = "/api/v0/.*";
    private static final String LOG = "/api/v0/acl-logs(/.*)?";

    private final TransactionTemplate transactions;

    AccessDelegationIntegrationTest(ApplicationContext context, PlatformTransactionManager transactionManager) {
        super(context);
        this.transactions = new TransactionTemplate(transactionManager);
    }

    /// Given: every kind of Statement that is kept for System Operators, each in a Role and a Group, and the
    /// administrators of the Instance, an Organization and a Project.
    /// Expect: they are refused on every way of giving it, and nothing is stored. A System Operator succeeds.
    @Tag("testcase:ACCESS-TC-0083:qrL3z0NF")
    @Tag("testcase:ACCESS-TC-0090:eJ0vgxVQ")
    @Tag("testcase:ACCESS-TC-0149:Dm84Jb5p")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0023")
    @Tag("requirement:AUTHORIZATION-BR-0036")
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("refuses administrators who give what is kept for system operators")
    void shouldRefuseEveryWayWhenAccessIsKept() {
        for (Place place : List.of(this.instance, this.organization, this.project)) {
            Targets targets = this.targets(place);
            for (Map<String, Object> kept : this.kept(place)) {
                // Arrange
                UUID statement = this.create(this.operator, place, "statements", kept);
                UUID role = this.create(this.operator, place, "roles", named());
                assertThat(this.setStatements(this.operator, place, role, statement).status()).isEqualTo(200);
                UUID group = this.create(this.operator, place, "groups", with(named(), "roleIds", role));
                Map<String, Object> copy = new LinkedHashMap<>(kept);
                copy.put("code", unique("copied"));
                Map<String, Change> changes = this.ways(place, targets, statement, role, group);
                changes.put("create the statement", new Change("POST", place.at("statements"), copy));
                List<@Nullable String> before = this.stored();

                // Act
                Map<String, Integer> refused = this.statuses(place.administrator(), changes);

                // Assert
                assertThat(refused).allSatisfy((way, status) ->
                    assertThat(status).as("%s %s in %s", way, kept, place.scope()).isEqualTo(REFUSED)
                );
                assertThat(this.stored()).isEqualTo(before);
            }
            UUID ordinary = this.create(
                place.administrator(),
                place,
                "statements",
                request(unique("ordinary"), "allow", "GET", "/api/v0/roles")
            );
            UUID role = this.role(place, unique("ordinary"), ordinary);
            UUID group = this.group(place, unique("ordinary"), role);
            assertThat(
                this.statuses(place.administrator(), this.ways(place, targets, ordinary, role, group))
            ).allSatisfy((way, status) -> assertThat(status).as(way).isBetween(200, 201));
        }
    }

    /// Given: people who have a broad Allow, and a Deny on the ACL log that reaches them through a Role, a child Role,
    /// a Group or a child Group.
    /// Expect: an Administrator is refused every change that takes the Deny away while the Allow stays.
    @Tag("testcase:ACCESS-TC-0087:Dmn7_5ov")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0023")
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("refuses administrators who remove a deny that keeps access away")
    void shouldRefuseWhenRemovedDenyKeptAccessAway() {
        for (Place place : List.of(this.instance, this.organization)) {
            // Arrange
            UUID broad = this.operatorRole(place, request(unique("broad"), "allow", "*", EVERYTHING));
            UUID deny = this.create(this.operator, place, "statements", request(unique("limit"), "deny", "*", LOG));
            UUID limit = this.create(this.operator, place, "roles", named());
            assertThat(this.setStatements(this.operator, place, limit, deny).status()).isEqualTo(200);
            UUID parentRole = this.create(this.operator, place, "roles", with(named(), "roleIds", limit));
            UUID group = this.create(this.operator, place, "groups", with(named(), "roleIds", limit));
            UUID parentGroup = this.create(this.operator, place, "groups", with(named(), "groupIds", group));
            UUID person = this.person();
            this.replace(place, person, List.of(broad, parentRole), List.of(parentGroup));
            UUID other = this.person();
            this.replace(place, other, List.of(broad, limit), List.of());
            UUID third = this.person();
            this.replace(place, third, List.of(broad), List.of(group));
            Map<String, Change> changes = Map.of(
                "delete the statement",
                new Change("DELETE", place.at("statements/" + deny), null),
                "take it from the role",
                new Change("PATCH", place.at("roles/" + limit + "/statements"), with(Map.of(), "statementIds")),
                "delete the role",
                new Change("DELETE", place.at("roles/" + limit), null),
                "take the child role",
                new Change("PATCH", place.at("roles/" + parentRole), with(Map.of(), "roleIds")),
                "take the role from the group",
                new Change("PATCH", place.at("groups/" + group), with(Map.of(), "roleIds")),
                "take the child group",
                new Change("PATCH", place.at("groups/" + parentGroup), with(Map.of(), "groupIds")),
                "delete the group",
                new Change("DELETE", place.at("groups/" + group), null),
                "take the role from the person",
                new Change("PATCH", place.at(grants(place, other)), with(Map.of(), "roleIds", broad)),
                "take the group from the person",
                new Change("PATCH", place.at(grants(place, third)), this.groupsOfPerson(place))
            );
            List<@Nullable String> before = this.stored();

            // Act
            Map<String, Integer> refused = this.statuses(place.administrator(), changes);

            // Assert
            assertThat(refused).allSatisfy((way, status) ->
                assertThat(status).as("%s in %s", way, place.scope()).isEqualTo(REFUSED)
            );
            assertThat(this.stored()).isEqualTo(before);
            // Without the Allow nothing is given, so the same person can lose both at once.
            assertThat(
                this.call(
                    place.administrator(),
                    "PATCH",
                    place.at(grants(place, other)),
                    with(Map.of(), "roleIds")
                ).status()
            ).isEqualTo(200);
        }
    }

    /// Given: people who can use a kept operation a little: with one method, or under a condition that is not met.
    /// Expect: an Administrator is refused who gives them all of it, and they can do no more than before.
    @Tag("testcase:ACCESS-TC-0084:7TIH4_a8")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0023")
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("refuses administrators who widen kept access that somebody has a little of")
    void shouldRefuseWhenKeptAccessGrows() {
        // Arrange
        String retention = "/api/v0/configuration/comment-retention";
        UUID viewer = this.operatorRole(this.instance, request(unique("viewer"), "allow", "GET", retention));
        UUID editor = this.operatorRole(this.instance, request(unique("editor"), "allow", "*", retention));
        String never = "return principal.username == \"nobody\";";
        UUID conditional = this.operatorRole(
            this.organization,
            statement(unique("conditional"), "allow", "request", "GET", "/api/v0/acl-logs", never)
        );
        UUID reader = this.operatorRole(this.organization, request(unique("reader"), "allow", "GET", LOG));
        UUID person = this.person(viewer);
        this.replace(this.organization, person, List.of(conditional), List.of());

        // Act
        Answer wider = this.call(
            this.administrator,
            "PATCH",
            "/api/v0/users/" + person,
            with(Map.of(), "roleIds", viewer, editor)
        );
        Answer unconditional = this.grant(
            this.organization.administrator(),
            this.organization,
            person,
            conditional,
            reader
        );

        // Assert
        assertThat(wider.status()).isEqualTo(REFUSED);
        assertThat(unconditional.status()).isEqualTo(REFUSED);
        assertThat(this.get(person, retention).status()).isEqualTo(200);
        assertThat(this.get(person, this.organization.at("acl-logs")).status()).isEqualTo(REFUSED);
    }

    /// Given: a Role and a Group with a broad Allow and a Deny on the ACL log, inside a Role and a Group that have the
    /// same Allow themselves.
    /// Expect: an Administrator cannot take Allow and Deny away together, because the outer ones keep the Allow. Once
    /// nobody has them, the Administrator can delete them.
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0023")
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("refuses administrators who remove a deny together with an allow that others keep")
    void shouldRefuseWhenAllowOfRemovedDenyIsKeptElsewhere() {
        for (Place place : List.of(this.instance, this.organization)) {
            // Arrange
            UUID allow = this.create(
                this.operator,
                place,
                "statements",
                request(unique("broad"), "allow", "*", EVERYTHING)
            );
            UUID deny = this.create(this.operator, place, "statements", request(unique("limit"), "deny", "*", LOG));
            UUID inner = this.create(this.operator, place, "roles", named());
            UUID outer = this.create(this.operator, place, "roles", with(named(), "roleIds", inner));
            assertThat(this.setStatements(this.operator, place, inner, allow, deny).status()).isEqualTo(200);
            assertThat(this.setStatements(this.operator, place, outer, allow).status()).isEqualTo(200);
            UUID broad = this.create(this.operator, place, "roles", named());
            assertThat(this.setStatements(this.operator, place, broad, allow).status()).isEqualTo(200);
            UUID group = this.create(this.operator, place, "groups", with(named(), "roleIds", inner));
            Map<String, Object> outerGroup = with(named(), "roleIds", broad);
            UUID parent = this.create(this.operator, place, "groups", with(outerGroup, "groupIds", group));
            Change emptyRole = new Change(
                "PATCH",
                place.at("roles/" + inner + "/statements"),
                with(Map.of(), "statementIds")
            );
            Change deleteRole = new Change("DELETE", place.at("roles/" + inner), null);
            Change emptyGroup = new Change("PATCH", place.at("groups/" + group), with(Map.of(), "roleIds"));
            Change deleteGroup = new Change("DELETE", place.at("groups/" + group), null);
            List<@Nullable String> before = this.stored();

            // Act
            Map<String, Integer> refused = this.statuses(
                place.administrator(),
                Map.of("role", emptyRole, "roles", deleteRole, "group", emptyGroup, "groups", deleteGroup)
            );

            // Assert
            assertThat(refused.values()).as(place.scope().toString()).containsOnly(REFUSED);
            assertThat(this.stored()).isEqualTo(before);
            this.call(this.operator, "PATCH", place.at("groups/" + parent), with(Map.of(), "groupIds"));
            this.call(this.operator, "PATCH", place.at("roles/" + outer), with(Map.of(), "roleIds"));
            assertThat(this.statuses(place.administrator(), Map.of("group", deleteGroup)).values()).containsOnly(200);
            assertThat(this.statuses(place.administrator(), Map.of("role", deleteRole)).values()).containsOnly(200);
        }
    }

    /// Given: a person with an Allow of an Organization, and a Deny of the Instance that counts in every Organization.
    /// Expect: an Administrator of the Instance cannot take the Deny away, although nothing changes in the Instance. A
    /// System Operator can, and somebody without such an Allow can lose the Deny.
    @Tag("testcase:ACCESS-TC-0089:S2x_k3gB")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0023")
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("refuses administrators of the instance who open access in an organization")
    void shouldRefuseWhenRemovedDenyCountsElsewhere() {
        // Arrange
        UUID limited = this.operatorRole(
            this.instance,
            applying(request(unique("limit"), "deny", "*", "/api/v0/roles"), "every_organization")
        );
        UUID reader = this.operatorRole(this.organization, request(unique("reader"), "allow", "GET", "/api/v0/roles"));
        UUID person = this.person(limited);
        UUID other = this.person(limited);
        this.replace(this.organization, person, List.of(reader), List.of());
        Map<String, Object> none = with(Map.of(), "roleIds");

        // Act
        Answer refused = this.call(this.administrator, "PATCH", "/api/v0/users/" + person, none);
        int still = this.get(person, this.organization.at("roles")).status();
        Answer harmless = this.call(this.administrator, "PATCH", "/api/v0/users/" + other, none);
        Answer accepted = this.call(this.operator, "PATCH", "/api/v0/users/" + person, none);

        // Assert
        assertThat(refused.status()).isEqualTo(REFUSED);
        assertThat(still).isEqualTo(REFUSED);
        assertThat(harmless.status()).isEqualTo(200);
        assertThat(accepted.status()).isEqualTo(200);
        assertThat(this.get(person, this.organization.at("roles")).status()).isEqualTo(200);
    }

    /// Given: people with an Allow on the ACL log for auditors, or with a broad Allow that a Deny refuses to contractors.
    /// Expect: an Administrator cannot open the access by giving or taking the Role that the condition asks for, whether
    /// directly or through a Group. Another Role without access is no problem.
    @Tag("testcase:ACCESS-TC-0093:aY5UVCLS")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0023")
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("refuses administrators who open access with a role that a condition asks for")
    void shouldRefuseWhenRoleSwitchesKeptAccess() {
        // Arrange
        Place place = this.instance;
        UUID auditor = this.role(place, "auditor-role");
        UUID contractor = this.role(place, "contractor-role");
        UUID harmless = this.role(place, "harmless-role");
        UUID forAuditors = this.operatorRole(
            place,
            statement(
                unique("auditors"),
                "allow",
                "request",
                "GET",
                "/api/v0/acl-logs",
                "return \"auditor-role\" in rolesOfUsers([principal.id]);"
            )
        );
        UUID broad = this.operatorRole(place, request(unique("broad"), "allow", "GET", "/api/v0/acl-logs"));
        UUID notForContractors = this.operatorRole(
            place,
            statement(
                unique("contractors"),
                "deny",
                "request",
                "*",
                LOG,
                "return \"contractor-role\" in rolesOfUsers([principal.id]);"
            )
        );
        UUID group = this.group(place, "empty-group");
        UUID person = this.person();
        this.replace(place, person, List.of(forAuditors), List.of(group));
        UUID limited = this.person();
        this.replace(place, limited, List.of(broad, notForContractors, contractor), List.of());
        int before = this.get(person, place.at("acl-logs")).status();
        int limitedBefore = this.get(limited, place.at("acl-logs")).status();

        UUID through = this.group(place, unique("contractors"), contractor);
        UUID third = this.person();
        this.replace(place, third, List.of(broad, notForContractors), List.of(through));

        // Act
        List<Integer> refused = List.of(
            this.setRoles(place.administrator(), place, person, forAuditors, auditor),
            this.call(
                place.administrator(),
                "PATCH",
                place.at("groups/" + group),
                with(Map.of(), "roleIds", auditor)
            ).status(),
            this.setRoles(place.administrator(), place, limited, broad, notForContractors),
            this.call(place.administrator(), "DELETE", place.at("roles/" + contractor), null).status(),
            this.call(
                place.administrator(),
                "PATCH",
                place.at("groups/" + through),
                with(Map.of(), "roleIds", notForContractors)
            ).status()
        );

        // Assert
        assertThat(this.get(third, place.at("acl-logs")).status()).isEqualTo(REFUSED);
        assertThat(List.of(before, limitedBefore)).containsOnly(REFUSED);
        assertThat(refused).containsOnly(REFUSED);
        assertThat(this.get(person, place.at("acl-logs")).status()).isEqualTo(REFUSED);
        assertThat(this.get(limited, place.at("acl-logs")).status()).isEqualTo(REFUSED);
        assertThat(this.setRoles(place.administrator(), place, person, forAuditors, harmless)).isEqualTo(200);
        assertThat(this.setRoles(this.operator, place, person, forAuditors, auditor)).isEqualTo(200);
        assertThat(this.get(person, place.at("acl-logs")).status()).isEqualTo(200);
    }

    /// Given: people whose Allow asks for a Role of one Role or Group by its identity, or whose Deny does, while nobody
    /// has that Role or Group.
    /// Expect: an Administrator cannot open the ACL log for them by changing or deleting it. A System Operator opens it by
    /// a change, while the Deny keeps refusing after its Role was deleted.
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0023")
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("refuses administrators who open access through a role or group that nobody has")
    void shouldRefuseWhenConditionNamesUnusedRoleOrGroup() {
        // Arrange
        Place place = this.instance;
        String log = "/api/v0/acl-logs";
        UUID asked = this.role(place, "asked-role");
        UUID deleted = this.role(place, "deleted-role");
        UUID unusedRole = this.role(place, unique("unused"));
        UUID unusedGroup = this.group(place, unique("unused"));
        // Its own Deny keeps nobody else away.
        UUID ownDeny = this.create(this.operator, place, "statements", request(unique("own"), "deny", "*", LOG));
        assertThat(this.setStatements(this.operator, place, unusedRole, ownDeny).status()).isEqualTo(200);
        String ofRole = "return \"asked-role\" in rolesOfRoles([\"" + unusedRole + "\"]);";
        String ofGroup = "return \"asked-role\" in rolesOfGroups([\"" + unusedGroup + "\"]);";
        String ofDeleted = "return \"deleted-role\" in rolesOfRoles([\"" + deleted + "\"]);";
        UUID byRole = this.person(
            this.operatorRole(place, statement(unique("by-role"), "allow", "request", "GET", log, ofRole))
        );
        UUID byGroup = this.person(
            this.operatorRole(place, statement(unique("by-group"), "allow", "request", "GET", log, ofGroup))
        );
        UUID denied = this.person(
            this.operatorRole(place, request(unique("broad"), "allow", "GET", log)),
            this.operatorRole(place, statement(unique("denied"), "deny", "request", "GET", log, ofDeleted))
        );
        Map<String, Change> changes = Map.of(
            "role",
            new Change("PATCH", place.at("roles/" + unusedRole), with(Map.of(), "roleIds", asked)),
            "group",
            new Change("PATCH", place.at("groups/" + unusedGroup), with(Map.of(), "roleIds", asked)),
            "deletion",
            new Change("DELETE", place.at("roles/" + deleted), null)
        );

        // Act
        Map<String, Integer> refused = this.statuses(place.administrator(), changes);

        // Assert
        assertThat(refused.values()).containsOnly(REFUSED);
        assertThat(List.of(byRole, byGroup, denied)).allSatisfy(person ->
            assertThat(this.get(person, log).status()).isEqualTo(REFUSED)
        );
        assertThat(this.statuses(this.operator, changes).values()).containsOnly(200);
        assertThat(List.of(byRole, byGroup)).allSatisfy(person ->
            assertThat(this.get(person, log).status()).isEqualTo(200)
        );
        // #697: The Deny asks for a Role that is gone, so nobody can tell whether it applies.
        assertThat(this.get(denied, log).status()).isEqualTo(REFUSED);
    }

    /// Given: a manager without a Delegation Allow, and a Role whose code is a part of the name of an installed Role that
    /// installed conditions ask for.
    /// Expect: the manager takes the Role from another Role and deletes it, because that only takes access away.
    @Tag("testcase:ACCESS-TC-0096:IpWDiKPo")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("does not mix up a role with one whose name contains its code")
    void shouldAcceptWhenRoleCodeIsPartOfAnotherName() {
        // Arrange
        Place place = this.instance;
        UUID manages = this.role(place, unique("manager"));
        this.replaceWithInstalled(place, manages, "%_delegation");
        UUID manager = this.person(manages);
        UUID child = this.role(place, "operator");
        UUID parent = this.create(this.operator, place, "roles", with(named(), "roleIds", child));
        this.person(parent);

        // Act
        int taken = this.call(manager, "PATCH", place.at("roles/" + parent), with(Map.of(), "roleIds")).status();
        this.call(this.operator, "PATCH", place.at("roles/" + parent), with(Map.of(), "roleIds", child));
        int deleted = this.call(manager, "DELETE", place.at("roles/" + child), null).status();

        // Assert
        assertThat(List.of(taken, deleted)).containsOnly(200);
    }

    /// Given: a broad Allow with a Deny on everything kept that is conditional, covers one method, or covers one address.
    /// Expect: an Administrator cannot give the two together, but can with a Deny that certainly covers all of it.
    @Tag("testcase:ACCESS-TC-0092:0X3PA-eU")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("refuses a broad allow with an uncertain deny")
    void shouldRefuseWhenDenyDoesNotCoverKeptAccess() {
        String kept = "/api/v0/(acl-logs|statement-playground)(/.*)?";
        UUID person = this.person();
        Map<Map<String, Object>, Integer> denies = Map.of(
            statement(unique("sometimes"), "deny", "request", "*", kept, "return principal.username == \"nobody\";"),
            REFUSED,
            request(unique("one-method"), "deny", "GET", kept),
            REFUSED,
            request(unique("one-address"), "deny", "*", "/api/v0/(acl-logs|statement-playground(/.*)?)"),
            REFUSED,
            request(unique("all"), "deny", "*", kept),
            200
        );
        UUID allow = this.create(
            this.operator,
            this.organization,
            "statements",
            request(unique("broad"), "allow", "*", EVERYTHING)
        );

        denies.forEach((deny, expected) -> {
            UUID role = this.create(this.operator, this.organization, "roles", named());
            UUID limit = this.create(this.operator, this.organization, "statements", deny);
            assertThat(this.setStatements(this.operator, this.organization, role, allow, limit).status()).isEqualTo(
                200
            );

            assertThat(this.grant(this.organization.administrator(), this.organization, person, role).status())
                .as(deny.toString())
                .isEqualTo(expected);
        });
    }

    /// Given: a manager with every Statement of an administrator except the Delegation Allow.
    /// Expect: they are refused every way of giving access, and still rename, save the same lists, take access away and
    /// create things without access. With the Delegation Allow the same requests succeed.
    @Tag("testcase:ACCESS-TC-0097:IRJ5qBZp")
    @Tag("testcase:ACCESS-TC-0098:vwXxdXa4")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0023")
    @Tag("requirement:AUTHORIZATION-BR-0036")
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("needs a delegation allow only for changes that give access")
    void shouldRefuseOnlyGivingWhenManagerHasNoDelegation() {
        for (Place place : List.of(this.instance, this.organization)) {
            // Arrange
            UUID role = this.role(place, unique("manager"));
            this.replaceWithInstalled(place, role, "%_delegation");
            UUID manager = this.person();
            this.replace(place, manager, List.of(role), List.of());
            UUID statement = this.create(
                place.administrator(),
                place,
                "statements",
                request(unique("ordinary"), "allow", "GET", "/api/v0/roles")
            );
            UUID given = this.role(place, unique("given"), statement);
            UUID group = this.group(place, unique("given"), given);
            Targets targets = this.targets(place);
            Map<String, Change> ways = this.ways(place, targets, statement, given, group);

            // Act + Assert
            assertThat(this.statuses(manager, ways)).allSatisfy((way, status) ->
                assertThat(status).as(way).isEqualTo(REFUSED)
            );
            assertThat(
                List.of(
                    this.call(
                        manager,
                        "PATCH",
                        place.at("roles/" + given),
                        with(Map.of("displayName", "Renamed"), "roleIds")
                    ).status(),
                    this.setStatements(manager, place, given, statement).status(),
                    this.call(
                        manager,
                        "PATCH",
                        place.at("groups/" + group),
                        with(Map.of("displayName", "Renamed"), "roleIds", given)
                    ).status(),
                    this.setStatements(manager, place, given).status(),
                    this.call(manager, "PATCH", place.at("groups/" + group), with(Map.of(), "roleIds")).status()
                )
            ).containsOnly(200);
            this.create(manager, place, "roles", named());
            this.create(manager, place, "groups", named());
            assertThat(this.setStatements(place.administrator(), place, given, statement).status()).isEqualTo(200);

            this.replaceWithInstalled(place, role, "nothing");
            assertThat(this.statuses(manager, this.ways(place, targets, statement, given, group))).allSatisfy(
                (way, status) -> assertThat(status).as(way).isBetween(200, 201)
            );

            // The sign-in stays the same, and the Delegation Allow is gone again.
            this.replaceWithInstalled(place, role, "%_delegation");
            assertThat(this.setStatements(manager, place, targets.role(), statement).status()).isEqualTo(200);
            assertThat(this.setStatements(manager, place, targets.role()).status()).isEqualTo(200);
            assertThat(this.setStatements(manager, place, targets.role(), statement).status()).isEqualTo(REFUSED);
        }
    }

    /// Given: a Role that gives more than an Administrator may give.
    /// Expect: they still rename it and add an ordinary Statement, and take the Role with all its access away.
    @Tag("testcase:ACCESS-TC-0101:eWqj_cQA")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("judges only what a change adds")
    void shouldAcceptWhenKeptAccessWasThereBefore() {
        // Arrange
        UUID log = this.create(this.operator, this.instance, "statements", request(unique("log"), "allow", "GET", LOG));
        UUID limit = this.create(
            this.operator,
            this.instance,
            "statements",
            request(unique("limit"), "deny", "GET", "/api/v0/acl-logs")
        );
        UUID ordinary = this.create(
            this.operator,
            this.instance,
            "statements",
            request(unique("ordinary"), "allow", "GET", "/api/v0/roles")
        );
        UUID role = this.create(this.operator, this.instance, "roles", named());
        assertThat(this.setStatements(this.operator, this.instance, role, log, limit).status()).isEqualTo(200);
        UUID person = this.person(role);

        // Act + Assert
        assertThat(
            this.call(this.administrator, "PATCH", "/api/v0/roles/" + role, Map.of("displayName", "Renamed")).status()
        ).isEqualTo(200);
        assertThat(
            this.setStatements(this.administrator, this.instance, role, log, limit, ordinary).status()
        ).isEqualTo(200);
        assertThat(
            this.call(this.administrator, "PATCH", "/api/v0/users/" + person, with(Map.of(), "roleIds")).status()
        ).isEqualTo(200);
        assertThat(this.setStatements(this.administrator, this.instance, role).status()).isEqualTo(200);
    }

    /// Given: somebody with a Delegation Allow who may not call the operation, or not reach the Role.
    /// Expect: the change is refused.
    @Tag("testcase:ACCESS-TC-0102:Sh5mfZU8")
    @Tag("testcase:ACCESS-TC-0144:jed9WA4O")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0036")
    @DisplayName("gives nothing for a delegation allow alone")
    void shouldRefuseWhenOnlyDelegationAllows() {
        // Arrange
        UUID delegation = this.create(
            this.operator,
            this.organization,
            "statements",
            delegation("everything_delegated", "allow", "return true;")
        );
        UUID call = this.create(
            this.operator,
            this.organization,
            "statements",
            request("call_everything", "allow", "*", EVERYTHING)
        );
        UUID onlyDelegation = this.create(this.operator, this.organization, "roles", named());
        UUID withCall = this.create(this.operator, this.organization, "roles", named());
        this.setStatements(this.operator, this.organization, onlyDelegation, delegation);
        this.setStatements(this.operator, this.organization, withCall, delegation, call);
        UUID first = this.person();
        UUID second = this.person();
        this.replace(this.organization, first, List.of(onlyDelegation), List.of());
        this.replace(this.organization, second, List.of(withCall), List.of());
        UUID target = this.role(this.organization, "changed-role");

        // Act + Assert
        String path = this.organization.at("roles/" + target);
        Map<String, Object> body = with(Map.of(), "roleIds", withCall);
        assertThat(this.call(first, "PATCH", path, body).status()).isEqualTo(REFUSED);
        assertThat(this.call(second, "PATCH", path, body).status()).isEqualTo(404);
        assertThat(this.call(this.operator, "PATCH", path, body).status()).isEqualTo(200);
    }

    /// Given: Delegation Denies of the Instance that apply in Organizations, held by a System Operator.
    /// Expect: a matching one refuses the change there and leaves the Instance alone.
    @Tag("testcase:ACCESS-TC-0103:KIHJIqGk")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0036")
    @DisplayName("lets a delegation deny win over a system operator")
    void shouldRefuseOperatorWhenDelegationDenyMatches() {
        // Arrange
        UUID deny = this.create(
            this.operator,
            this.instance,
            "statements",
            applying(
                delegation("no_support_here", "deny", "return \"support-role\" in change.roles;"),
                "every_organization"
            )
        );
        UUID limited = this.create(this.operator, this.instance, "roles", named());
        this.setStatements(this.operator, this.instance, limited, deny);
        UUID person = this.person(this.installed.role("system-operator"), limited);
        UUID target = this.person();
        UUID support = this.role(this.organization, "support-role");
        UUID other = this.role(this.organization, "other-role");
        UUID supportOfInstance = this.role(this.instance, "support-role");

        // Act + Assert
        assertThat(this.grant(person, this.organization, target, support).status()).isEqualTo(REFUSED);
        assertThat(this.grant(person, this.organization, target, other).status()).isEqualTo(200);
        assertThat(
            this.call(person, "PATCH", "/api/v0/users/" + target, with(Map.of(), "roleIds", supportOfInstance)).status()
        ).isEqualTo(200);
    }

    /// Given: a manager with a Delegation Allow and a Delegation Deny that limits it.
    /// Expect: they give both together, and neither the Allow alone nor another Allow of their own.
    @Tag("testcase:ACCESS-TC-0104:s7_nNpJ8")
    @Tag("testcase:ACCESS-TC-0149:Dm84Jb5p")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("passes delegation on only with its limits")
    void shouldRefuseWhenLimitOfDelegationIsLeftOut() {
        // Arrange
        Place place = this.organization;
        UUID base = this.role(place, "manager-base");
        this.replaceWithInstalled(place, base, "%_delegation");
        UUID allow = this.create(
            this.operator,
            place,
            "statements",
            delegation("may_give", "allow", "return !change.expandsDelegation;")
        );
        UUID limit = this.create(
            this.operator,
            place,
            "statements",
            delegation("may_not_give", "deny", "return \"secret-role\" in change.roles;")
        );
        UUID delegating = this.create(this.operator, place, "roles", named());
        this.setStatements(this.operator, place, delegating, allow, limit);
        UUID manager = this.person();
        this.replace(place, manager, List.of(base, delegating), List.of());
        UUID target = this.role(place, "target-role");

        // Act + Assert
        assertThat(this.setStatements(manager, place, target, allow).status()).isEqualTo(REFUSED);
        assertThat(this.setStatements(manager, place, target, allow, limit).status()).isEqualTo(200);
        assertThat(this.setStatements(manager, place, target, allow).status()).isEqualTo(REFUSED);
        assertThat(
            this.call(
                manager,
                "POST",
                place.at("statements"),
                delegation("made_up_by_manager", "allow", "return true;")
            ).status()
        ).isEqualTo(REFUSED);
    }

    /// Given: Statements of Delegation scope whose condition cannot be evaluated.
    /// Expect: they are refused at creation with the reason, and nothing is stored.
    @Tag("testcase:ACCESS-TC-0107:sLi-STIy")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("refuses a delegation condition that cannot be evaluated")
    void shouldRefuseStatementWhenDelegationConditionIsInvalid() {
        List<@Nullable String> before = this.stored();
        for (String policy : List.of(
            "return change.unknown;",
            "return object.code == \"a\";",
            "return change.roles;",
            "true",
            "return confersAccessTo(\"GET\");"
        )) {
            Answer answer = this.call(
                this.operator,
                "POST",
                "/api/v0/statements",
                delegation("invalid_delegation", "allow", policy)
            );

            assertThat(answer.status()).as(policy).isEqualTo(400);
            assertThat(answer.json().path("error").path("message").asString()).isNotBlank();
        }
        assertThat(this.stored()).isEqualTo(before);
    }

    /// Given: a System Operator who is adding the ACL log to a Role while an Administrator gives that Role.
    /// Expect: the Administrator waits until the addition is stored, and is then refused.
    @Tag("testcase:ACCESS-TC-0109:MvRSdWiG")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("judges what a role gives after a change that happens at the same time")
    void shouldWaitWhenAccessRulesChangeAtTheSameTime() throws Exception {
        // Arrange
        UUID log = this.create(
            this.operator,
            this.organization,
            "statements",
            request("read_the_log", "allow", "GET", LOG)
        );
        UUID role = this.role(this.organization, "growing-role");
        UUID child = this.role(this.organization, "growing-child");
        UUID group = this.group(this.organization, "growing-group", role);
        assertThat(
            this.call(
                this.organization.administrator(),
                "PATCH",
                this.organization.at("roles/" + role),
                with(Map.of(), "roleIds", child)
            ).status()
        ).isEqualTo(200);
        UUID person = this.person();
        List<Map<String, Object>> given = List.of(
            with(Map.of(), "roleIds", role),
            with(Map.of(), "roleIds", child),
            with(Map.of(), "groupIds", group)
        );

        for (Map<String, Object> grants : given) {
            try (var executor = Executors.newSingleThreadExecutor()) {
                // Act
                Future<Integer> administrator = Objects.requireNonNull(
                    this.transactions.execute(_ -> {
                        this.jdbc.queryForList(
                            "select id from access_scopes where id = ? for update",
                            this.organization.id()
                        );
                        this.jdbc.update(
                            "insert into role_statements (role_id, statement_id) values (?, ?)",
                            child,
                            log
                        );
                        Future<Integer> waiting = executor.submit(() ->
                            this.call(
                                this.organization.administrator(),
                                "PATCH",
                                this.organization.at("grants/users/" + person),
                                grants
                            ).status()
                        );
                        assertThatThrownBy(() -> waiting.get(700, TimeUnit.MILLISECONDS)).isInstanceOf(
                            TimeoutException.class
                        );
                        return waiting;
                    })
                );

                // Assert
                assertThat(administrator.get(20, TimeUnit.SECONDS)).as(grants.toString()).isEqualTo(REFUSED);
            }
            this.jdbc.update("delete from role_statements where role_id = ?", child);
        }
    }

    /// Lists what only a System Operator may give in an access scope.
    private List<Map<String, Object>> kept(Place place) {
        Stream<Map<String, Object>> everywhere = Stream.of(
            request(unique("log"), "allow", "GET", "/api/v0/acl-logs"),
            request(unique("log"), "allow", "*", "/api/v0/acl-logs/[^/]+"),
            request(unique("log"), "allow", "GET", "/api/v0/a.*"),
            request(unique("all"), "allow", "*", EVERYTHING),
            request(unique("playground"), "allow", "POST", "/api/v0/statement-playground/runs"),
            delegation(unique("delegation"), "allow", "return true;")
        );
        Stream<Map<String, Object>> instance = Stream.of(
            request(unique("effective"), "allow", "GET", "/api/v0/users/[^/]+/effective-statements"),
            request(unique("retention"), "allow", "PATCH", "/api/v0/configuration/.*"),
            applying(request(unique("elsewhere"), "allow", "GET", "/api/v0/roles"), "every_organization"),
            applying(request(unique("elsewhere"), "deny", "GET", "/api/v0/roles"), "everywhere"),
            applying(request(unique("elsewhere"), "allow", "GET", "/api/v0/roles"), "organization", this.organization)
        );
        return (place.scope().isInstance() ? Stream.concat(everywhere, instance) : everywhere).toList();
    }

    /// Lists every request that gives a Statement, a Role with it, or a Group with that Role.
    private Map<String, Change> ways(Place place, Targets targets, UUID statement, UUID role, UUID group) {
        Map<String, Change> ways = new LinkedHashMap<>();
        ways.put(
            "statement to a role",
            new Change(
                "PATCH",
                place.at("roles/" + targets.role() + "/statements"),
                with(Map.of(), "statementIds", statement)
            )
        );
        ways.put("role to a new role", new Change("POST", place.at("roles"), with(named(), "roleIds", role)));
        ways.put(
            "role to a role",
            new Change("PATCH", place.at("roles/" + targets.parentRole()), with(Map.of(), "roleIds", role))
        );
        ways.put("role to a new group", new Change("POST", place.at("groups"), with(named(), "roleIds", role)));
        ways.put(
            "role to a group",
            new Change("PATCH", place.at("groups/" + targets.group()), with(Map.of(), "roleIds", role))
        );
        ways.put("group to a new group", new Change("POST", place.at("groups"), with(named(), "groupIds", group)));
        ways.put(
            "group to a group",
            new Change("PATCH", place.at("groups/" + targets.parentGroup()), with(Map.of(), "groupIds", group))
        );
        ways.put(
            "role to a person",
            new Change("PATCH", place.at(grants(place, targets.person())), with(Map.of(), "roleIds", role))
        );
        ways.put(
            "group to a person",
            new Change("PATCH", place.at(grants(place, targets.member())), this.groupsOfPerson(place, group))
        );
        if (place.scope().isInstance()) {
            for (Map.Entry<String, UUID> access : Map.of("roleIds", role, "groupIds", group).entrySet()) {
                Map<String, Object> person = Map.of(
                    "username",
                    unique("person"),
                    "firstName",
                    "New",
                    "lastName",
                    "Person"
                );
                ways.put(
                    access.getKey() + " to a new person",
                    new Change("POST", "/api/v0/users", with(person, access.getKey(), access.getValue()))
                );
            }
        }
        return ways;
    }

    private Map<String, Integer> statuses(UUID person, Map<String, Change> changes) {
        Map<String, Integer> statuses = new LinkedHashMap<>();
        changes.forEach((way, change) ->
            statuses.put(way, this.call(person, change.method(), change.path(), change.body()).status())
        );
        return statuses;
    }

    private Targets targets(Place place) {
        return new Targets(
            this.role(place, unique("target")),
            this.role(place, unique("target")),
            this.group(place, unique("target")),
            this.group(place, unique("target")),
            this.person(),
            this.person()
        );
    }

    private UUID operatorRole(Place place, Map<String, Object> statement) {
        UUID role = this.create(this.operator, place, "roles", named());
        UUID id = this.create(this.operator, place, "statements", statement);
        assertThat(this.setStatements(this.operator, place, role, id).status()).isEqualTo(200);
        return role;
    }

    /// Gives a Role the Statements of the installed administrator of the access scope, except those with a code like
    /// the pattern.
    private void replaceWithInstalled(Place place, UUID role, String except) {
        List<UUID> statements = this.jdbc
            .queryForList(
                """
                select s.id from statements s
                join role_statements rs on rs.statement_id = s.id
                join roles r on r.id = rs.role_id
                where r.access_scope_id = ? and r.managed and s.code not like ?
                    and r.code in ('administrator', 'organization-administrator')
                """,
                UUID.class,
                place.id(),
                except
            )
            .stream()
            .map(Objects::requireNonNull)
            .toList();
        assertThat(this.setStatements(this.operator, place, role, statements.toArray(UUID[]::new)).status()).isEqualTo(
            200
        );
    }

    private void replace(Place place, UUID person, List<UUID> roles, List<UUID> groups) {
        assertThat(
            this.call(
                this.operator,
                "PATCH",
                place.at(grants(place, person)),
                Map.of(
                    "roleIds",
                    roles,
                    "groupIds",
                    Objects.requireNonNull(this.groupsOfPerson(place, groups.toArray(UUID[]::new)).get("groupIds"))
                )
            ).status()
        ).isEqualTo(200);
    }

    /// Lists the Groups of a person there. In the Instance, everybody stays in the Global Group.
    private Map<String, Object> groupsOfPerson(Place place, UUID... ids) {
        Stream<UUID> stays = place.scope().isInstance() ? Stream.of(this.installed.group("global")) : Stream.of();
        return with(Map.of(), "groupIds", Stream.concat(Arrays.stream(ids), stays).toArray(UUID[]::new));
    }

    private int setRoles(UUID by, Place place, UUID person, UUID... roles) {
        return this.call(by, "PATCH", place.at(grants(place, person)), with(Map.of(), "roleIds", roles)).status();
    }

    private static String grants(Place place, UUID person) {
        return (place.scope().isInstance() ? "users/" : "grants/users/") + person;
    }

    private static Map<String, Object> named() {
        return Map.of("code", unique("new"), "displayName", "New");
    }

    private static Map<String, Object> with(Map<String, Object> body, String list, UUID... ids) {
        Map<String, Object> result = new LinkedHashMap<>(body);
        result.put(list, List.of(ids));
        return result;
    }

    private record Change(String method, String path, @Nullable Map<String, Object> body) {}

    private record Targets(UUID role, UUID parentRole, UUID group, UUID parentGroup, UUID person, UUID member) {}
}
