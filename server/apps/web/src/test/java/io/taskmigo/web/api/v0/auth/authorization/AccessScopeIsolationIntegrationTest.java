package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.identity.provisioning.IdentityProvisioningException;
import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import tools.jackson.databind.JsonNode;

/// Keeps the access rules and grants of the Instance, two Organizations and two Projects apart.
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
@Tag("feature/search")
class AccessScopeIsolationIntegrationTest extends AccessScopeTestSupport {

    private static final String LIST_ROLES = "/api/v0/roles";

    AccessScopeIsolationIntegrationTest(ApplicationContext context) {
        super(context);
    }

    /// Given: a Role of one Organization that allows reading Roles, and a Role with the same code in every other
    /// access scope that allows nothing.
    /// Expect: its holder reads Roles there, and nothing in the Instance, the other Organization or a Project.
    @Tag("testcase:ACCESS-TC-0112:V4m0XJ8j")
    @Tag("testcase:ACCESS-TC-0113:WvzqumSN")
    @Tag("testcase:ACCESS-TC-0141:PKVJtSc2")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0020")
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @DisplayName("gives access only in the scope that owns the role")
    void shouldGiveAccessOnlyThereWhenRoleBelongsToScope() {
        // Arrange
        List<Place> places = List.of(
            this.instance,
            this.organization,
            this.otherOrganization,
            this.project,
            this.otherProject
        );

        for (Place owner : places) {
            UUID person = this.person();
            UUID role = this.readerRole(owner, "reader");
            this.give(owner, person, role);

            for (Place place : places) {
                // Act
                Answer answer = this.get(person, place.at("roles"));

                // Assert
                assertThat(answer.status())
                    .as("%s in %s", owner.scope(), place.scope())
                    .isEqualTo(place == owner ? 200 : 403);
            }
        }
    }

    /// Given: the administrator of each access scope.
    /// Expect: nobody but the System Operator reads or changes the access rules of another one, not even an
    /// Organization Administrator those of a Project of the Organization.
    @Tag("testcase:ACCESS-TC-0114:85wf3qim")
    @Tag("testcase:ACCESS-TC-0144:jed9WA4O")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0033")
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @Tag("requirement:AUTHORIZATION-AC-0022")
    @DisplayName("keeps administrators in their own scope")
    void shouldRefuseWhenAdministratorActsElsewhere() {
        // Arrange
        List<Place> places = List.of(this.instance, this.organization, this.otherOrganization, this.project);

        for (Place own : places) {
            for (Place place : places) {
                Map<String, String> role = Map.of("code", unique("role"), "displayName", "New");

                // Act
                int read = this.get(own.administrator(), place.at("statements")).status();
                int changed = this.call(own.administrator(), "POST", place.at("roles"), role).status();

                // Assert
                assertThat(List.of(read, changed))
                    .as("%s in %s", own.scope(), place.scope())
                    .isEqualTo(own == place ? List.of(200, 201) : List.of(403, 403));
            }
        }
        for (Place place : places) {
            Map<String, String> role = Map.of("code", unique("role"), "displayName", "New");
            assertThat(this.call(this.operator, "POST", place.at("roles"), role).status()).isEqualTo(201);
            assertThat(this.get(this.operator, place.at("groups")).status()).isEqualTo(200);
        }
    }

    /// Given: a System Operator without any grant in an Organization who loses the Role.
    /// Expect: the sign-in that worked in the Organization is refused at once.
    @Tag("testcase:ACCESS-TC-0144:jed9WA4O")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0022")
    @DisplayName("ends the access of a system operator everywhere with the role")
    void shouldRefuseEverywhereWhenOperatorLosesRole() {
        String token = this.token(this.operator);
        assertThat(this.send(token, "GET", this.organization.at("roles"), null).status()).isEqualTo(200);

        this.api().patchJson("/api/v0/users/" + this.operator, "{\"roleIds\":[]}");

        assertThat(this.send(token, "GET", this.organization.at("roles"), null).status()).isEqualTo(403);
    }

    /// Given: Roles of an Organization with the codes of the installed Roles of the Instance.
    /// Expect: their holder has nothing, in the Organization and in the Instance.
    @Tag("testcase:ACCESS-TC-0145:2iNxtxLl")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0022")
    @DisplayName("gives nothing for a role that only shares its code with an installed one")
    void shouldGiveNothingWhenRoleOnlySharesInstalledCode() {
        UUID person = this.person();
        UUID operatorCode = this.role(this.organization, "system-operator");
        UUID administratorCode = this.role(this.organization, "administrator");
        assertThat(
            this.grant(
                this.organization.administrator(),
                this.organization,
                person,
                operatorCode,
                administratorCode
            ).status()
        ).isEqualTo(200);

        assertThat(this.get(person, this.organization.at("roles")).status()).isEqualTo(403);
        assertThat(this.get(person, LIST_ROLES).status()).isEqualTo(403);
    }

    /// Given: Statements with the same code in two Organizations, one allowing and one denying the same operation.
    /// Expect: each decides only in its own, also right after the other was used, and after one was replaced.
    @Tag("testcase:ACCESS-TC-0115:An_DfOIu")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0031")
    @DisplayName("tells statements with the same code apart")
    void shouldDecideByOwnConditionWhenCodesAreEqual() {
        // Arrange
        UUID person = this.person();
        this.give(this.organization, person, this.readerRole(this.organization, "reader"));
        UUID otherRole = this.readerRole(this.otherOrganization, "reader");
        this.give(this.otherOrganization, person, otherRole);
        UUID never = this.create(
            this.otherOrganization.administrator(),
            this.otherOrganization,
            "statements",
            request("read_roles_never", "deny", "GET", LIST_ROLES)
        );
        this.create(
            this.organization.administrator(),
            this.organization,
            "statements",
            request("read_roles_never", "allow", "GET", LIST_ROLES)
        );
        assertThat(this.get(person, this.otherOrganization.at("roles")).status()).isEqualTo(200);

        // Act + Assert
        this.addStatement(this.otherOrganization, otherRole, never);
        for (int turn = 0; turn < 2; turn++) {
            assertThat(this.get(person, this.organization.at("roles")).status()).isEqualTo(200);
            assertThat(this.get(person, this.otherOrganization.at("roles")).status()).isEqualTo(403);
        }

        this.call(
            this.otherOrganization.administrator(),
            "DELETE",
            this.otherOrganization.at("statements/" + never),
            null
        );
        assertThat(this.get(person, this.otherOrganization.at("roles")).status()).isEqualTo(200);
        assertThat(this.get(this.operator, this.otherOrganization.at("roles")).status()).isEqualTo(200);
    }

    /// Given: a code that the Instance, two Organizations and a Project all use for a Role, a Group and a Statement.
    /// Expect: a second one in the same access scope is refused, also when two requests use a code at once.
    @Tag("testcase:ACCESS-TC-0116:z0GYzXuL")
    @Tag("testcase:ACCESS-TC-0130:zNQm3gcv")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0031")
    @DisplayName("lets each scope use a code once")
    void shouldRefuseCodeWhenScopeUsesItAlready() throws Exception {
        for (Place place : List.of(this.instance, this.organization, this.otherOrganization, this.project)) {
            Map<String, Map<String, ?>> bodies = Map.of(
                "roles",
                Map.of("code", "shared-code", "displayName", "Shared"),
                "groups",
                Map.of("code", "shared-code", "displayName", "Shared"),
                "statements",
                request("shared_code", "allow", "GET", LIST_ROLES)
            );
            bodies.forEach((resource, body) -> {
                assertThat(this.call(place.administrator(), "POST", place.at(resource), body).status()).isEqualTo(201);
                assertThat(this.call(place.administrator(), "POST", place.at(resource), body).status())
                    .as(resource)
                    .isEqualTo(resource.equals("statements") ? 400 : 409);
            });
        }

        Callable<Integer> create = () ->
            this.call(
                this.organization.administrator(),
                "POST",
                this.organization.at("roles"),
                Map.of("code", "raced-code", "displayName", "Raced")
            ).status();
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(create);
            var second = executor.submit(create);
            assertThat(List.of(first.get(), second.get())).containsExactlyInAnyOrder(201, 409);
        }
    }

    /// Given: a Role, a Group and a Statement in the Instance, two Organizations and a Project.
    /// Expect: putting one of them into something of another access scope is refused like an identity that does not
    /// exist, and nothing is stored.
    @Tag("testcase:ACCESS-TC-0117:WHibvZ5C")
    @Test
    @Tag("requirement:AUTHORIZATION-AC-0020")
    @Tag("requirement:AUTHORIZATION-BR-0031")
    @DisplayName("refuses every relation between two scopes")
    void shouldRefuseWhenRelationCrossesScopes() {
        // Arrange
        List<Place> places = List.of(this.instance, this.organization, this.otherOrganization, this.project);
        Map<Place, Things> things = places.stream().collect(Collectors.toMap(place -> place, this::things));
        UUID person = this.person();
        List<@Nullable String> before = this.stored();

        for (Place place : places) {
            Things own = Objects.requireNonNull(things.get(place));
            for (Place other : places) {
                if (place == other) {
                    continue;
                }
                Things foreign = Objects.requireNonNull(things.get(other));
                UUID unknown = UUID.randomUUID();
                List<List<Request>> pairs = List.of(
                    pair("PATCH", "roles/" + own.role() + "/statements", "statementIds", foreign.statement(), unknown),
                    pair("PATCH", "roles/" + own.role(), "roleIds", foreign.role(), unknown),
                    pair("PATCH", "groups/" + own.group(), "roleIds", foreign.role(), unknown),
                    pair("PATCH", "groups/" + own.group(), "groupIds", foreign.group(), unknown),
                    pair("PATCH", grantsPath(place, person), "roleIds", foreign.role(), unknown),
                    pair("PATCH", grantsPath(place, person), "groupIds", foreign.group(), unknown)
                );
                for (List<Request> pair : pairs) {
                    // Act
                    Answer refused = this.send(place, pair.getFirst());
                    Answer missing = this.send(place, pair.getLast());

                    // Assert
                    // #697: In the Instance, the rule about the System Operator Role judges the lists first.
                    boolean judged = place == this.instance && !pair.getFirst().path().endsWith("/statements");
                    assertThat(refused.status())
                        .as("%s in %s", pair.getFirst(), place.scope())
                        .isEqualTo(judged ? 403 : 400);
                    assertThat(refused.json().path("error")).isEqualTo(missing.json().path("error"));
                }
            }
        }
        assertThat(this.stored()).isEqualTo(before);
    }

    /// Given: a Role, a Group and a Statement of each access scope, also an installed one, and a System Operator who may
    /// manage all.
    /// Expect: naming one of them while another access scope is selected answers as if it did not exist.
    @Tag("testcase:ACCESS-TC-0118:SXLoUV60")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @DisplayName("does not find something of another scope by its identity")
    void shouldReturnNotFoundWhenIdentityBelongsToAnotherScope() {
        List<Place> places = List.of(this.instance, this.organization, this.otherOrganization, this.project);
        Map<Place, Things> things = places.stream().collect(Collectors.toMap(place -> place, this::things));
        List<@Nullable String> before = this.stored();

        for (Place place : places) {
            for (Place other : places) {
                if (place == other) {
                    continue;
                }
                Things foreign = Objects.requireNonNull(things.get(other));
                Map<String, String> name = Map.of("displayName", "Changed");
                assertThat(
                    List.of(
                        this.get(this.operator, place.at("roles/" + foreign.role())).status(),
                        this.call(this.operator, "PATCH", place.at("roles/" + foreign.role()), name).status(),
                        this.call(this.operator, "DELETE", place.at("roles/" + foreign.role()), null).status(),
                        this.get(this.operator, place.at("groups/" + foreign.group())).status(),
                        this.call(this.operator, "PATCH", place.at("groups/" + foreign.group()), name).status(),
                        this.call(this.operator, "DELETE", place.at("groups/" + foreign.group()), null).status(),
                        this.call(
                            this.operator,
                            "DELETE",
                            place.at("statements/" + foreign.statement()),
                            null
                        ).status(),
                        this.call(
                            this.operator,
                            "DELETE",
                            place.at("statements/" + this.id("statements", other)),
                            null
                        ).status()
                    )
                )
                    .as("%s in %s", other.scope(), place.scope())
                    .containsOnly(404);
            }
        }
        assertThat(this.stored()).isEqualTo(before);
    }

    /// Given: things in every access scope.
    /// Expect: each list, its filter and its total contain only what the selected access scope owns.
    @Tag("testcase:ACCESS-TC-0119:Bog8nmrB")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @DisplayName("lists only what the selected scope owns")
    void shouldListOnlyOwnThingsWhenScopeIsSelected() {
        List<Place> places = List.of(this.instance, this.organization, this.otherOrganization, this.project);
        places.forEach(place -> {
            this.role(place, "own-" + place.scope().type().name().toLowerCase(Locale.ROOT) + "-" + place.id());
        });

        for (Place place : places) {
            String filter = (place.query().isEmpty() ? "?" : "&") + "filterBy=";
            Answer all = this.get(place.administrator(), place.at("roles"));
            Answer filtered = this.get(
                place.administrator(),
                place.at("roles") + filter + encoded("contains(object.code, \"own-\")")
            );

            assertThat(all.codes())
                .filteredOn(code -> code.startsWith("own-"))
                .singleElement()
                .asString()
                .endsWith(place.id().toString());
            assertThat(filtered.status()).as(filtered.json().toString()).isEqualTo(200);
            assertThat(filtered.codes()).hasSize(1);
            assertThat(
                filtered.json().path("meta").path("pagination").path("offset").path("totalItems").asInt()
            ).isEqualTo(1);
        }
    }

    /// Given: a person with grants in the Instance, an Organization and its Project.
    /// Expect: replacing those of one leaves the others and the profile, in every direction.
    @Tag("testcase:ACCESS-TC-0121:nCBOpNYp")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @DisplayName("replaces the grants of one scope only")
    void shouldKeepOtherGrantsWhenGrantsOfOneScopeAreReplaced() {
        // Arrange
        UUID person = this.person();
        List<Place> places = List.of(this.instance, this.organization, this.project);
        Map<Place, UUID> roles = places
            .stream()
            .collect(Collectors.toMap(place -> place, place -> this.role(place, "granted")));
        roles.forEach((place, role) -> this.give(place, person, role));
        Counts before = this.grants(person);

        // Act
        assertThat(this.grant(this.organization.administrator(), this.organization, person).status()).isEqualTo(200);
        Counts afterOrganization = this.grants(person);
        this.api().patchJson("/api/v0/users/" + person, "{\"lastName\":\"Changed\",\"roleIds\":[]}");
        Counts afterInstance = this.grants(person);

        // Assert
        assertThat(before).isEqualTo(new Counts(1, 1, 1));
        assertThat(afterOrganization).isEqualTo(new Counts(1, 0, 1));
        assertThat(afterInstance).isEqualTo(new Counts(0, 0, 1));
        assertThat(
            this.get(this.operator, "/api/v0/users/" + person)
                .data()
                .path("lastName")
                .asString()
        ).isEqualTo("Changed");
    }

    /// Given: a person with a Role in the Instance, in two Organizations and in a Project.
    /// Expect: changing and then removing what they have in one Organization leaves their account, its status and its
    /// Roles in the Instance, the other Organization and the Project as they were.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @Tag("testcase:WORKSPACE-TC-0231:XLvvhOb0")
    @DisplayName("keeps the account and other access when access to one Organization changes")
    void shouldKeepAccountAndOtherAccessWhenOrganizationGrantsChange() {
        // Arrange
        UUID person = this.person();
        for (Place place : List.of(this.instance, this.organization, this.otherOrganization, this.project)) {
            this.give(place, person, this.role(place, "kept-access"));
        }
        UUID replacement = this.role(this.organization, "replacement");
        JsonNode account = this.get(this.operator, "/api/v0/users/" + person).data();
        JsonNode elsewhere = this.get(this.operator, this.otherOrganization.at("grants/users/" + person)).data();
        JsonNode inProject = this.get(this.operator, this.project.at("grants/users/" + person)).data();
        UUID administrator = this.organization.administrator();

        for (UUID[] roles : List.of(new UUID[] { replacement }, new UUID[0])) {
            // Act
            assertThat(this.grant(administrator, this.organization, person, roles).status()).isEqualTo(200);

            // Assert
            assertThat(
                this.get(this.operator, this.organization.at("grants/users/" + person))
                    .data()
                    .path("roles")
                    .path("assigned")
                    .size()
            ).isEqualTo(roles.length);
            assertThat(this.get(this.operator, "/api/v0/users/" + person).data()).isEqualTo(account);
            assertThat(this.get(this.operator, this.otherOrganization.at("grants/users/" + person)).data()).isEqualTo(
                elsewhere
            );
            assertThat(this.get(this.operator, this.project.at("grants/users/" + person)).data()).isEqualTo(inProject);
        }
    }

    /// Given: people who manage grants, the System User, a suspended, a disabled and a deleted person.
    /// Expect: nobody changes their own grants, and everybody who may not receive some reads as unknown.
    @Tag("testcase:ACCESS-TC-0123:QZsO9lbo")
    @Tag("testcase:ACCESS-TC-0125:eO2joU3e")
    @Tag("testcase:ACCESS-TC-0127:LIt1nfYh")
    @Tag("testcase:ACCESS-TC-0129:TjFUiXZF")
    @Test
    @Tag("requirement:USER-BR-0004")
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @DisplayName("refuses grants to oneself and to people who are not active")
    void shouldRefuseWhenPersonMayNotReceiveGrants() {
        // Arrange
        UUID role = this.role(this.organization, "granted");
        UUID deleted = this.person();
        this.give(this.organization, deleted, role);
        this.api().users().delete(deleted);

        // Act + Assert
        assertThat(
            this.grant(
                this.organization.administrator(),
                this.organization,
                this.organization.administrator(),
                role
            ).status()
        ).isEqualTo(404);
        assertThat(this.grant(this.operator, this.organization, this.operator, role).status()).isEqualTo(404);
        List<UUID> others = new ArrayList<>();
        others.add(
            Objects.requireNonNull(
                this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
            )
        );
        for (String status : List.of("SUSPENDED", "DISABLED")) {
            UUID other = this.person();
            this.jdbc.update("update users set status = ? where id = ?", status, other);
            others.add(other);
        }
        others.add(deleted);
        assertThat(others).hasSize(4);
        for (UUID by : List.of(this.organization.administrator(), this.operator)) {
            assertThat(others).allSatisfy(other ->
                assertThat(this.grant(by, this.organization, other, role).status()).isEqualTo(404)
            );
        }
        assertThat(
            this.grant(this.organization.administrator(), this.organization, UUID.randomUUID(), role).status()
        ).isEqualTo(404);
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from subject_role_bindings where subject_id = ?",
                Integer.class,
                deleted
            )
        ).isZero();
    }

    /// Given: a manager whose Role was made by a System Operator. It allows changing grants and giving access, and has no
    /// Deny for the manager's own grants.
    /// Expect: the manager gives access to somebody else and never to themselves, in an Organization and a Project.
    @Tag("testcase:ACCESS-TC-0124:dkSS8_Da")
    @Test
    @Tag("requirement:USER-BR-0004")
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @DisplayName("refuses grants to oneself whatever a custom role allows")
    void shouldRefuseOwnGrantsWhenRoleHasNoDeny() {
        for (Place place : List.of(this.organization, this.project)) {
            // Arrange
            String path = "/api/v0/grants/users/[^/]+";
            UUID manages = this.create(
                this.operator,
                place,
                "roles",
                Map.of("code", unique("manages"), "displayName", "Manages grants")
            );
            assertThat(
                this.setStatements(
                    this.operator,
                    place,
                    manages,
                    this.create(this.operator, place, "statements", request(unique("call"), "allow", "*", path)),
                    this.create(
                        this.operator,
                        place,
                        "statements",
                        object(unique("reach"), "allow", "PATCH", path, "true")
                    ),
                    this.create(this.operator, place, "statements", delegation(unique("give"), "allow", "return true;"))
                ).status()
            ).isEqualTo(200);
            UUID manager = this.person();
            assertThat(this.grant(this.operator, place, manager, manages).status()).isEqualTo(200);
            UUID role = this.role(place, unique("wanted"));
            List<@Nullable String> before = this.stored();

            // Act
            int own = this.grant(manager, place, manager, manages, role).status();
            int ownGroups = this.call(
                manager,
                "PATCH",
                place.at("grants/users/" + manager),
                Map.of("groupIds", List.of())
            ).status();

            // Assert
            assertThat(List.of(own, ownGroups)).containsOnly(404);
            assertThat(this.stored()).isEqualTo(before);
            assertThat(this.grant(manager, place, this.person(), role).status()).isEqualTo(200);
        }
    }

    /// Given: the managed Roles of an Organization and a Project.
    /// Expect: neither its administrator nor a System Operator changes or deletes them or their Statements.
    @Tag("testcase:ACCESS-TC-0131:yzWmyPVN")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @Tag("requirement:AUTHORIZATION-FR-0016")
    @DisplayName("keeps the managed role of a scope as it is")
    void shouldRefuseWhenManagedRoleIsChanged() {
        for (Place place : List.of(this.organization, this.project)) {
            UUID role = this.id("roles", place);
            UUID statement = this.id("statements", place);
            List<@Nullable String> before = this.stored();

            for (UUID person : List.of(place.administrator(), this.operator)) {
                assertThat(
                    List.of(
                        this.call(person, "PATCH", place.at("roles/" + role), Map.of("displayName", "Mine")).status(),
                        this.call(person, "DELETE", place.at("roles/" + role), null).status(),
                        this.setStatements(person, place, role).status(),
                        this.call(person, "DELETE", place.at("statements/" + statement), null).status()
                    )
                ).containsOnly(409);
            }
            assertThat(this.stored()).isEqualTo(before);
        }
    }

    /// Given: an Organization, and a setup that names nobody, somebody deleted, or the System User.
    /// Expect: the setup fails, and nothing of it is stored.
    @Tag("testcase:ACCESS-TC-0151:GN-X8Vwp")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0019")
    @DisplayName("sets up nothing without an active administrator")
    void shouldStoreNothingWhenSetupNamesNoAdministrator() {
        // Arrange
        UUID organizationId = this.storeOrganization("third");
        UUID deleted = this.person();
        this.api().users().delete(deleted);
        UUID system = this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class);
        List<@Nullable String> before = this.stored();

        for (List<UUID> administrators : List.of(
            List.<UUID>of(),
            List.of(deleted),
            List.of(Objects.requireNonNull(system)),
            List.of(UUID.randomUUID())
        )) {
            // Act + Assert
            assertThatThrownBy(() ->
                AuditContexts.run(CONTEXT, () -> this.provisioning.setUp(organizationId, null, administrators))
            ).isInstanceOf(IdentityProvisioningException.class);
        }
        assertThat(this.stored()).isEqualTo(before);
        assertThat(
            this.jdbc.queryForObject("select count(*) from access_scopes where id = ?", Integer.class, organizationId)
        ).isZero();
    }

    /// Given: a new Project, whose Organization has an administrator, and a second setup that names somebody else.
    /// Expect: only the named person receives the Role, and the second setup gives nothing.
    @Tag("testcase:ACCESS-TC-0153:8nMX_AV-")
    @Tag("testcase:ACCESS-TC-0154:1OS8Sqta")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0019")
    @DisplayName("gives the administrator role only to the people named at the first setup")
    void shouldGiveRoleOnlyToNamedPeopleWhenScopeIsSetUp() {
        UUID later = this.person();
        AuditContexts.run(CONTEXT, () ->
            this.provisioning.setUp(this.organization.id(), this.project.id(), List.of(later))
        );

        List<@Nullable UUID> holders = this.jdbc.queryForList(
            """
            select b.subject_id from subject_role_bindings b join roles r on r.id = b.role_id
            where r.access_scope_id = ?
            """,
            UUID.class,
            this.project.id()
        );
        assertThat(holders).containsExactly(this.project.administrator());
    }

    /// Given: a change in the Instance, in an Organization and in a Project.
    /// Expect: the audit events of the last two name their access scope.
    @Tag("testcase:ACCESS-TC-0132:D7R44TQW")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @DisplayName("names the scope in audit events")
    void shouldNameScopeInAuditWhenChangeHappensThere() {
        String expected = "select changes_json from audit_logs where entity_type = 'role' and entity_id = ?";
        UUID ofInstance = this.role(this.instance, "audited");
        UUID ofOrganization = this.role(this.organization, "audited");
        UUID ofProject = this.role(this.project, "audited");

        assertThat(this.jdbc.queryForObject(expected, String.class, ofInstance.toString())).doesNotContain(
            "accessScope"
        );
        assertThat(this.jdbc.queryForObject(expected, String.class, ofOrganization.toString())).contains(
            "organization:" + this.organization.id()
        );
        assertThat(this.jdbc.queryForObject(expected, String.class, ofProject.toString())).contains(
            "project:" + this.project.id()
        );
    }

    /// Given: a Statement and a Role of an Organization.
    /// Expect: creating the Statement, giving it to the Role, saving the same list again and deleting it leave one event
    /// for each change that did something, each with the access scope.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @Tag("requirement:AUDIT-FR-0004")
    @DisplayName("audits statements and what a role has directly")
    void shouldAuditWhenStatementsChange() {
        // Arrange
        UUID role = this.role(this.organization, unique("audited"));

        // Act
        UUID statement = this.create(
            this.organization.administrator(),
            this.organization,
            "statements",
            request("audited_statement", "allow", "GET", LIST_ROLES)
        );
        for (int times = 0; times < 2; times++) {
            assertThat(
                this.setStatements(this.organization.administrator(), this.organization, role, statement).status()
            ).isEqualTo(200);
        }
        assertThat(
            this.call(
                this.organization.administrator(),
                "DELETE",
                this.organization.at("statements/" + statement),
                null
            ).status()
        ).isEqualTo(200);

        // Assert
        String scope = "organization:" + this.organization.id();
        assertThat(this.audited("statement", statement)).satisfiesExactly(
            created -> assertThat(created).startsWith("CREATE ").contains(scope, "audited_statement", LIST_ROLES),
            deleted -> assertThat(deleted).startsWith("DELETE ").contains(scope, "audited_statement")
        );
        assertThat(this.audited("role", role)).satisfiesExactly(
            created -> assertThat(created).startsWith("CREATE "),
            changed -> assertThat(changed).startsWith("UPDATE ").contains(scope, statement.toString())
        );
    }

    /// Given: audit events about a Statement, a Role and a person cannot be written.
    /// Expect: changing what the Role has and what the person has in an Organization fails, and nothing is stored.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @Tag("requirement:AUDIT-FR-0010")
    @DisplayName("undoes a change that cannot be audited")
    void shouldStoreNothingWhenAuditFails() {
        // Arrange
        Place place = this.organization;
        UUID role = this.role(place, unique("kept"));
        UUID statement = this.create(
            place.administrator(),
            place,
            "statements",
            request("kept_statement", "allow", "GET", LIST_ROLES)
        );
        UUID person = this.person();
        List<@Nullable String> before = this.stored();
        this.jdbc.execute("alter table audit_logs add constraint no_audit check (false) not valid");
        List<Integer> statuses;
        try {
            // Act
            statuses = List.of(
                this.setStatements(place.administrator(), place, role, statement).status(),
                this.grant(place.administrator(), place, person, role).status(),
                this.call(place.administrator(), "DELETE", place.at("statements/" + statement), null).status(),
                this.call(
                    place.administrator(),
                    "POST",
                    place.at("statements"),
                    request("lost_statement", "allow", "GET", LIST_ROLES)
                ).status()
            );
        } finally {
            this.jdbc.execute("alter table audit_logs drop constraint no_audit");
        }

        // Assert
        assertThat(statuses).allSatisfy(status -> assertThat(status).isGreaterThanOrEqualTo(400));
        assertThat(this.stored()).isEqualTo(before);
        assertThat(this.setStatements(place.administrator(), place, role, statement).status()).isEqualTo(200);
    }

    private List<@Nullable String> audited(String type, UUID id) {
        return this.jdbc.queryForList(
            """
            select operation || ' ' || changes_json from audit_logs
            where entity_type = ? and entity_id = ? order by occurred_at, operation
            """,
            String.class,
            type,
            id.toString()
        );
    }

    /// Given: invalid changes in an Organization: a cycle, an unknown child and a condition that cannot be read.
    /// Expect: each is refused as in the Instance, and nothing is stored.
    @Tag("testcase:ACCESS-TC-0130:zNQm3gcv")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0018")
    @DisplayName("applies the ordinary rules in every scope")
    void shouldRefuseInvalidChangeWhenScopeIsSelected() {
        for (Place place : List.of(this.instance, this.organization)) {
            UUID child = this.role(place, "cycle-child");
            UUID parent = this.create(
                place.administrator(),
                place,
                "roles",
                Map.of("code", "cycle-parent", "displayName", "Parent", "roleIds", List.of(child))
            );
            List<@Nullable String> before = this.stored();

            assertThat(
                this.send(place, new Request("PATCH", "roles/" + child, Map.of("roleIds", List.of(parent)))).status()
            ).isEqualTo(400);
            assertThat(
                this.send(
                    place,
                    new Request("PATCH", "roles/" + parent, Map.of("roleIds", List.of(UUID.randomUUID())))
                ).status()
                // #697: In the Instance, the rule about the System Operator Role judges the list first.
            ).isEqualTo(place == this.instance ? 403 : 400);
            assertThat(
                this.send(
                    place,
                    new Request(
                        "POST",
                        "statements",
                        statement("broken_condition", "allow", "request", "GET", LIST_ROLES, "return nonsense(")
                    )
                ).status()
            ).isEqualTo(400);
            assertThat(this.stored()).isEqualTo(before);
        }
    }

    private Answer send(Place place, Request request) {
        return this.call(place.administrator(), request.method(), place.at(request.path()), request.body());
    }

    private UUID readerRole(Place place, String code) {
        UUID call = this.create(
            place.administrator(),
            place,
            "statements",
            request("read_roles", "allow", "GET", LIST_ROLES)
        );
        UUID see = this.create(
            place.administrator(),
            place,
            "statements",
            object("see_roles", "allow", "GET", LIST_ROLES, "true")
        );
        return this.role(place, code, call, see);
    }

    private void addStatement(Place place, UUID role, UUID statement) {
        List<UUID> statements = Stream.concat(
            this.jdbc
                .queryForList("select statement_id from role_statements where role_id = ?", UUID.class, role)
                .stream()
                .map(Objects::requireNonNull),
            Stream.of(statement)
        ).toList();
        assertThat(
            this.setStatements(place.administrator(), place, role, statements.toArray(UUID[]::new)).status()
        ).isEqualTo(200);
    }

    private void give(Place place, UUID person, UUID role) {
        Answer answer = place.scope().isInstance()
            ? this.call(this.administrator, "PATCH", "/api/v0/users/" + person, Map.of("roleIds", List.of(role)))
            : this.grant(place.administrator(), place, person, role);
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
    }

    private Things things(Place place) {
        return new Things(
            this.role(place, "foreign-role"),
            this.group(place, "foreign-group"),
            this.create(
                place.administrator(),
                place,
                "statements",
                request("foreign_statement", "allow", "GET", LIST_ROLES)
            )
        );
    }

    /// Counts the direct Roles of a person in the Instance, the Organization and its Project.
    private Counts grants(UUID person) {
        return new Counts(
            assigned(this.get(this.operator, "/api/v0/users/" + person)),
            assigned(this.get(this.operator, this.organization.at("grants/users/" + person))),
            assigned(this.get(this.operator, this.project.at("grants/users/" + person)))
        );
    }

    private static int assigned(Answer answer) {
        assertThat(answer.status()).isEqualTo(200);
        return answer.data().path("roles").path("assigned").size();
    }

    /// Returns one managed Role or Statement of an access scope.
    private UUID id(String table, Place place) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select id from " + table + " where access_scope_id = ? order by code limit 1",
                UUID.class,
                place.id()
            )
        );
    }

    private static String grantsPath(Place place, UUID person) {
        return (place.scope().isInstance() ? "users/" : "grants/users/") + person;
    }

    private static List<Request> pair(String method, String path, String list, UUID foreign, UUID unknown) {
        return List.of(
            new Request(method, path, Map.of(list, List.of(foreign))),
            new Request(method, path, Map.of(list, List.of(unknown)))
        );
    }

    private static String encoded(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private record Request(String method, String path, Map<String, ?> body) {}

    private record Things(UUID role, UUID group, UUID statement) {}

    private record Counts(int instance, int organization, int project) {}
}
