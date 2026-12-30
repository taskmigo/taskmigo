package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;

import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.InstalledAccess;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateGroupRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateRoleRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import io.taskmigo.web.security.CredentialRevisionClaim;
import jakarta.persistence.EntityManagerFactory;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Gives the System Operator Role through the real API, with the Statements that the product installs.
///
/// The shared client is signed in as a System Operator and prepares the data.
@Tag("feature/access")
@Tag("feature/tickets")
class SystemOperatorAssignmentIntegrationTest extends ApiIntegrationTestSupport {

    private static final String REFUSED = "403";
    private static final AuditContext CONTEXT = AuditContext.system(
        "test",
        AuditExecutor.test("web-test"),
        AuditCause.test("installed-access")
    );
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final HttpClient HTTP = HttpClient.newHttpClient();

    private final AuthorizationProvisioningService authorization;
    private final GroupProvisioningService groupProvisioning;
    private final UserService users;
    private final JdbcTemplate jdbc;
    private final NimbusJwtEncoder tokens;
    private final Statistics statistics;

    private UUID systemOperator = new UUID(0, 0);
    private UUID administrator = new UUID(0, 0);
    private UUID customManager = new UUID(0, 0);
    private UUID member = new UUID(0, 0);
    private UUID administratorRole = new UUID(0, 0);
    private UUID global = new UUID(0, 0);

    SystemOperatorAssignmentIntegrationTest(
        AuthorizationProvisioningService authorization,
        GroupProvisioningService groupProvisioning,
        UserService users,
        JdbcTemplate jdbc,
        JWKSource<SecurityContext> keys,
        EntityManagerFactory entityManagerFactory
    ) {
        this.authorization = authorization;
        this.groupProvisioning = groupProvisioning;
        this.users = users;
        this.jdbc = jdbc;
        this.tokens = new NimbusJwtEncoder(keys);
        this.statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        this.statistics.setStatisticsEnabled(true);
    }

    /// The Administrator has nothing but the installed Role. The other manager has a Role of the customer that allows
    /// the same changes, and Basic User through the Global Group like everybody.
    @BeforeEach
    void createManagers() {
        InstalledAccess installed = AuditContexts.call(CONTEXT, () ->
            InstalledAccess.install(this.authorization, this.groupProvisioning)
        );
        this.systemOperator = installed.role("system-operator");
        this.administratorRole = installed.role("administrator");
        this.global = installed.group("global");
        this.administrator = this.user(List.of(this.administratorRole), List.of());
        UUID customRole = this.role(List.of());
        this.api()
            .roles()
            .replaceStatements(
                customRole,
                this.jdbc
                    .queryForList(
                        """
                        select s.id from statements s join role_statements r on r.statement_id = s.id
                        where r.role_id = ? and s.code not like 'system_operator_role_deny_%'
                        """,
                        UUID.class,
                        this.administratorRole
                    )
                    .stream()
                    .map(Objects::requireNonNull)
                    .toList()
            );
        this.customManager = this.user(List.of(customRole), List.of(installed.group("global")));
        this.member = this.user(List.of(), List.of(installed.group("global")));
    }

    /// Verifies that nobody without the Role can give it, whichever request assigns it.
    ///
    /// Given: two managers who may do everything else, and the Role itself, a Role with it two levels below, a Group
    /// that has it and a Group whose child Group has it.
    /// Expect: every request is refused, and neither the access nor the new name in it is stored.
    @Tag("testcase:ACCESS-TC-0027:LZ-deENP")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @Tag("requirement:AUTHORIZATION-AC-0019")
    @DisplayName("refuses everyone else who gives the system operator role")
    void shouldRefuseEveryRequestWhenManagerIsNoSystemOperator() throws Exception {
        // Arrange
        Targets targets = this.targets();
        Map<String, Change> changes = this.changes(targets);
        List<Integer> stored = this.stored();

        // Act
        Map<String, String> administrator = this.answers(changes, this.administrator);
        Map<String, String> customManager = this.answers(changes, this.customManager);

        // Assert
        assertThat(administrator)
            .hasSize(20)
            .allSatisfy((change, answer) -> assertThat(answer).as(change).isEqualTo(REFUSED));
        assertThat(customManager)
            .hasSize(20)
            .allSatisfy((change, answer) -> assertThat(answer).as(change).isEqualTo(REFUSED));
        assertThat(this.stored()).isEqualTo(stored);
        assertThat(targets.paths()).allSatisfy(path -> {
            JsonNode target = this.read(path);
            assertThat(target.toString()).doesNotContain("Changed");
            assertThat(assigned(target, "roles")).isEmpty();
            assertThat(assigned(target, "groups")).isSubsetOf(this.global);
        });
    }

    /// Verifies that the same requests work for a System Operator.
    ///
    /// Given: somebody who holds the Role, and the requests that are refused to everyone else.
    /// Expect: every request succeeds, and a person who got the Role can give it to the next one.
    @Tag("testcase:ACCESS-TC-0028:j-H4xywZ")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @Tag("requirement:AUTHORIZATION-AC-0019")
    @DisplayName("lets a system operator give the role")
    void shouldAcceptEveryRequestWhenManagerIsSystemOperator() throws Exception {
        // Arrange
        UUID operator = this.user(List.of(this.systemOperator), List.of());
        Targets targets = this.targets();
        UUID next = this.user(List.of(), List.of());

        // Act
        Map<String, String> answers = this.answers(this.changes(targets), operator);
        this.api().patchJson("/api/v0/users/" + targets.person(), roles(this.systemOperator));
        String passedOn = this.send(targets.person(), "PATCH", "/api/v0/users/" + next, roles(this.systemOperator));

        // Assert
        assertThat(answers)
            .hasSize(20)
            .allSatisfy((change, answer) -> assertThat(answer).startsWith(change.startsWith("POST") ? "201" : "200"));
        assertThat(passedOn).startsWith("200");
        assertThat(assigned(this.read("/api/v0/users/" + next), "roles")).containsExactly(this.systemOperator);
    }

    /// Verifies who may change how long deleted comments are kept.
    ///
    /// Given: the installed Administrator and a System Operator.
    /// Expect: the Administrator is refused and the System Operator succeeds.
    @Test
    @Tag("requirement:TICKET-FR-0015")
    @DisplayName("lets only a system operator change the comment retention")
    void shouldRefuseRetentionWhenManagerIsNoSystemOperator() throws Exception {
        // Arrange
        UUID operator = this.user(List.of(this.systemOperator), List.of());
        String path = "/api/v0/configuration/comment-retention";

        // Act
        String refused = this.send(this.administrator, "PATCH", path, "{\"days\":30}");
        String accepted = this.send(operator, "PATCH", path, "{\"days\":14}");

        // Assert
        assertThat(refused).startsWith("403");
        assertThat(accepted).startsWith("200");
    }

    /// Verifies that the Role counts however the person got it.
    ///
    /// Given: people who hold the Role only through a Group, a child Group or a parent Role.
    /// Expect: each of them can give it.
    @Tag("testcase:ACCESS-TC-0029:m_c7baY-")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @DisplayName("counts a system operator role that is inherited")
    void shouldAcceptRequestWhenRoleOfManagerIsInherited() throws Exception {
        // Arrange
        UUID group = this.group(List.of(), List.of(this.systemOperator));
        UUID parentGroup = this.group(List.of(group), List.of());
        UUID parentRole = this.role(List.of(this.systemOperator));
        List<UUID> operators = List.of(
            this.user(List.of(), List.of(group)),
            this.user(List.of(), List.of(parentGroup)),
            this.user(List.of(parentRole), List.of())
        );

        for (UUID operator : operators) {
            UUID person = this.user(List.of(), List.of());

            // Act
            String answer = this.send(operator, "PATCH", "/api/v0/users/" + person, roles(this.systemOperator));

            // Assert
            assertThat(answer).startsWith("200");
        }
    }

    /// Verifies that a lost Role counts at once.
    ///
    /// Given: a signed-in manager who could give the Role until it was removed from them.
    /// Expect: their next request with the same sign-in is refused.
    @Tag("testcase:ACCESS-TC-0030:3XvreqFC")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @Tag("requirement:AUTHORIZATION-BR-0014")
    @DisplayName("refuses a manager who is no longer a system operator")
    void shouldRefuseRequestWhenRoleOfManagerWasRemoved() throws Exception {
        // Arrange
        UUID former = this.user(List.of(this.administratorRole, this.systemOperator), List.of());
        UUID person = this.user(List.of(), List.of());
        String path = "/api/v0/users/" + person;
        String token = this.token(former);

        // Act
        String before = this.send(token, "PATCH", path, roles(this.systemOperator));
        this.api().patchJson(path, roles());
        this.api().patchJson("/api/v0/users/" + former, roles(this.administratorRole));
        String after = this.send(token, "PATCH", path, roles(this.systemOperator));

        // Assert
        assertThat(before).startsWith("200");
        assertThat(after).isEqualTo(REFUSED);
    }

    /// Verifies that others can still be managed after they got the Role.
    ///
    /// Given: a person, a Group and a Role that have the System Operator Role.
    /// Expect: a manager without it saves a new name and one more Role, and the System Operator Role stays.
    @Tag("testcase:ACCESS-TC-0031:wnTemk2p")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @Tag("requirement:AUTHORIZATION-AC-0019")
    @DisplayName("keeps an existing system operator role when something else changes")
    void shouldKeepRoleWhenManagerChangesSomethingElse() throws Exception {
        // Arrange
        UUID other = this.role(List.of());
        List<String> paths = List.of(
            "/api/v0/users/" + this.user(List.of(this.systemOperator), List.of()),
            "/api/v0/groups/" + this.group(List.of(), List.of(this.systemOperator)),
            "/api/v0/roles/" + this.role(List.of(this.systemOperator))
        );

        for (String path : paths) {
            String name = path.contains("/users/") ? "lastName" : "displayName";
            String body = "{\"" + name + "\":\"Changed\"," + roles(this.systemOperator, other).substring(1);

            // Act
            String answer = this.send(this.administrator, "PATCH", path, body);

            // Assert
            assertThat(answer).startsWith("200");
            JsonNode target = this.read(path);
            assertThat(target.path(name).asString()).isEqualTo("Changed");
            assertThat(assigned(target, "roles")).containsExactlyInAnyOrder(this.systemOperator, other);
        }
    }

    /// Verifies that what brings the Role stays too when the whole list is sent again.
    ///
    /// Given: a person and a Group that have the System Operator Role only through a Group, and a Role that has it only
    /// through another Role.
    /// Expect: a manager without it adds one more entry to the same list, and what brings the Role stays.
    @Tag("testcase:ACCESS-TC-0032:LvhWVFpB")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @DisplayName("keeps an inherited system operator role when something else changes")
    void shouldKeepInheritedRoleWhenManagerChangesSomethingElse() throws Exception {
        // Arrange
        UUID group = this.group(List.of(), List.of(this.systemOperator));
        UUID otherGroup = this.group(List.of(), List.of());
        UUID role = this.role(List.of(this.systemOperator));
        UUID otherRole = this.role(List.of());
        String person = "/api/v0/users/" + this.user(List.of(), List.of(group));
        String parentGroup = "/api/v0/groups/" + this.group(List.of(group), List.of());
        String parentRole = "/api/v0/roles/" + this.role(List.of(role));
        String groups = "{\"groupIds\":[\"" + group + "\",\"" + otherGroup + "\"]}";

        // Act
        String personAnswer = this.send(this.administrator, "PATCH", person, this.keepingGlobal(groups));
        String groupAnswer = this.send(this.administrator, "PATCH", parentGroup, groups);
        String roleAnswer = this.send(this.administrator, "PATCH", parentRole, roles(role, otherRole));

        // Assert
        assertThat(List.of(personAnswer, groupAnswer, roleAnswer)).containsOnly("200");
        assertThat(assigned(this.read(person), "groups")).containsExactlyInAnyOrder(this.global, group, otherGroup);
        assertThat(assigned(this.read(parentGroup), "groups")).containsExactlyInAnyOrder(group, otherGroup);
        assertThat(assigned(this.read(parentRole), "roles")).containsExactlyInAnyOrder(role, otherRole);
    }

    /// Verifies that removing the Role is not limited, but giving it back is.
    ///
    /// Given: a person, a Group and a Role that have the System Operator Role.
    /// Expect: a manager without it removes it, and cannot add it again.
    @Tag("testcase:ACCESS-TC-0033:yk7Y-4lG")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @DisplayName("lets a manager remove the system operator role but not add it again")
    void shouldRefuseRoleWhenManagerRemovedItBefore() throws Exception {
        // Arrange
        List<String> paths = List.of(
            "/api/v0/users/" + this.user(List.of(this.systemOperator), List.of()),
            "/api/v0/groups/" + this.group(List.of(), List.of(this.systemOperator)),
            "/api/v0/roles/" + this.role(List.of(this.systemOperator))
        );

        for (String path : paths) {
            // Act
            String removed = this.send(this.administrator, "PATCH", path, roles());
            String added = this.send(this.administrator, "PATCH", path, roles(this.systemOperator));

            // Assert
            assertThat(removed).startsWith("200");
            assertThat(added).isEqualTo(REFUSED);
            assertThat(assigned(this.read(path), "roles")).isEmpty();
        }
    }

    /// Verifies that every other Role is still given freely.
    ///
    /// Given: an Administrator, the installed Administrator Role and a Group that has it.
    /// Expect: a new person gets both, and an existing one too.
    @Tag("testcase:ACCESS-TC-0082:1NrekIEJ")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @DisplayName("lets an administrator give every other role")
    void shouldAcceptRequestWhenAdministratorGivesAnotherRole() throws Exception {
        // Arrange
        UUID group = this.group(List.of(), List.of(this.administratorRole));
        String access = "\"roleIds\":[\"%s\"],\"groupIds\":[\"%s\"]".formatted(this.administratorRole, group);
        Targets targets = this.targets();

        // Act
        Map<String, String> answers = this.answers(this.changes(targets, "another Role", access), this.administrator);

        // Assert
        assertThat(answers)
            .hasSize(4)
            .allSatisfy((change, answer) -> assertThat(answer).as(change).startsWith("20"));
        assertThat(assigned(this.read("/api/v0/users/" + targets.person()), "roles")).containsExactly(
            this.administratorRole
        );
    }

    /// Verifies that a body is refused when Access Control cannot tell what it gives, and never judged by a guess.
    ///
    /// Given: bodies that repeat a list, that hold no list or no id, that are no JSON, and that use another character
    /// set.
    /// Expect: an Administrator is refused each time and nothing changes, while a System Operator, about whom no list
    /// has to be read, gets the usual answer about an invalid body.
    @Tag("testcase:ACCESS-TC-0034:ZZaAB2oX")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @DisplayName("refuses an administrator whose request cannot be read")
    void shouldRefuseRequestWhenBodyCannotBeRead() throws Exception {
        // Arrange
        UUID person = this.user(List.of(), List.of());
        String path = "/api/v0/users/" + person;
        UUID operator = this.user(List.of(this.systemOperator), List.of());
        List<String> bodies = List.of(
            "{\"roleIds\":[],\"roleIds\":[\"" + this.systemOperator + "\"]}",
            "{\"roleIds\":\"" + this.systemOperator + "\"}",
            "{\"roleIds\":[\"no-id\"]}",
            "{\"roleIds\":[1]}",
            "{\"roleIds\":["
        );

        for (String body : bodies) {
            // Act
            String refused = this.send(this.administrator, "PATCH", path, body);
            String invalid = this.send(operator, "PATCH", path, body);

            // Assert
            assertThat(refused).as(body).isEqualTo(REFUSED);
            assertThat(invalid).as(body).isEqualTo("400");
        }
        String otherCharacters = this.send(
            this.token(this.administrator),
            "PATCH",
            path,
            "{\"lastName\":\"Changed\"}",
            "application/json;charset=ISO-8859-1"
        );
        assertThat(otherCharacters).isEqualTo(REFUSED);
        assertThat(assigned(this.read(path), "roles")).isEmpty();
    }

    /// Verifies that a rule never takes an unknown id for one that brings no Role.
    ///
    /// Given: a rule for every way to ask for Roles, as an Allow and as a Deny, first with the id of something that
    /// exists, then after it was deleted for good, then with an id that nothing ever had.
    /// Expect: the request is allowed only while the id exists.
    @Tag("testcase:ACCESS-TC-0276:sN8RNkx8")
    @ParameterizedTest(name = "{0} {1}")
    @CsvSource({
        "allow, rolesOfUsers",
        "allow, rolesOfGroups",
        "allow, rolesOfRoles",
        "deny, rolesOfUsers",
        "deny, rolesOfGroups",
        "deny, rolesOfRoles",
    })
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @Tag("requirement:AUTHORIZATION-BR-0014")
    @DisplayName("[#739] refuses a request when a rule asks for the roles of something unknown")
    void shouldRefuseRequestWhenRuleAsksForUnknownId(String effect, String function) throws Exception {
        // Arrange
        this.api().patchJson("/api/v0/configuration", "{\"retention\":{\"user\":\"P0D\"}}");
        String kind = function.substring("rolesOf".length()).toLowerCase(Locale.ROOT);
        UUID asked = switch (kind) {
            case "users" -> this.user(List.of(), List.of());
            case "groups" -> this.group(List.of(), List.of());
            default -> this.role(List.of());
        };
        String known = this.token(this.personWithRule(effect, function, asked));
        String unknown = this.token(this.personWithRule(effect, function, UUID.randomUUID()));

        // Act
        String existing = this.send(known, "GET", "/api/v0/roles", "");
        this.api().send(HttpMethod.DELETE, "/api/v0/" + kind + "/" + asked, Map.of(), null);
        String erased = this.send(known, "GET", "/api/v0/roles", "");
        String neverExisted = this.send(unknown, "GET", "/api/v0/roles", "");

        // Assert
        assertThat(existing).isEqualTo("200");
        assertThat(erased).isEqualTo(REFUSED);
        assertThat(neverExisted).isEqualTo(REFUSED);
    }

    /// Verifies what happens to a request that names a Role or Group which does not exist.
    ///
    /// Given: every request that assigns access, with an id that was deleted, that never existed or that belongs to
    /// something of another kind, alone and among known ones.
    /// Expect: an Administrator is refused, a System Operator, who passes the rule, reads that it does not exist, and
    /// nothing is stored for either.
    @Tag("testcase:ACCESS-TC-0277:A-sLupqT")
    @Tag("testcase:ACCESS-TC-0280:c8kNuUTb")
    @Tag("testcase:ACCESS-TC-0281:w9UOo0pA")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @DisplayName("[#739] refuses a request that names an unknown role or group")
    void shouldRefuseRequestWhenRoleOrGroupIsUnknown() throws Exception {
        // Arrange
        UUID role = this.role(List.of());
        UUID group = this.group(List.of(), List.of());
        UUID deletedRole = this.role(List.of());
        UUID deletedGroup = this.group(List.of(), List.of());
        this.api().roles().delete(deletedRole);
        this.api().groups().delete(deletedGroup);
        Targets targets = this.targets();
        UUID operator = this.user(List.of(this.systemOperator), List.of());
        Map<String, Change> changes = new LinkedHashMap<>();
        Map.of("deleted", deletedRole, "made up", UUID.randomUUID(), "a Group", group).forEach((way, id) -> {
            changes.putAll(this.roleChanges(targets, way + " as Role", list("roleIds", id)));
            changes.putAll(this.roleChanges(targets, way + " among Roles", list("roleIds", role, id)));
        });
        Map.of("deleted", deletedGroup, "made up", UUID.randomUUID(), "a Role", role).forEach((way, id) -> {
            changes.putAll(this.changes(targets, way + " as Group", list("groupIds", id)));
            changes.putAll(this.changes(targets, way + " among Groups", list("groupIds", group, id)));
        });
        List<Integer> stored = this.stored();

        // Act
        Map<String, String> refused = this.answers(changes, this.administrator);
        Map<String, String> missing = this.answers(changes, operator);
        String reason = this.api()
            .send(HttpMethod.PATCH, "/api/v0/users/" + targets.person(), Map.of(), roles(deletedRole))
            .getBody();

        // Assert
        assertThat(refused)
            .hasSize(60)
            .allSatisfy((change, answer) -> assertThat(answer).as(change).isEqualTo(REFUSED));
        assertThat(missing)
            .hasSize(60)
            .allSatisfy((change, answer) -> assertThat(answer).as(change).isIn("400", "404"));
        assertThat(reason).contains("do not exist");
        assertThat(this.stored()).isEqualTo(stored);
        assertThat(targets.paths()).allSatisfy(path -> {
            JsonNode target = this.read(path);
            assertThat(target.toString()).doesNotContain("Changed");
            assertThat(assigned(target, "roles")).isEmpty();
            assertThat(assigned(target, "groups")).isSubsetOf(this.global);
        });
    }

    /// Verifies that a request without an unknown id is never refused as if it had one.
    ///
    /// Given: ids that are sent twice, that bring the same Role or Group, or that bring nothing, and lists that are
    /// left out, null or empty.
    /// Expect: an Administrator creates and renames people, Groups and Roles with all of them.
    @Tag("testcase:ACCESS-TC-0278:XhbOJN8Y")
    @Tag("testcase:ACCESS-TC-0279:veM0EfzW")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @DisplayName("accepts a request when every role and group is known")
    void shouldAcceptRequestWhenEverythingIsKnown() throws Exception {
        // Arrange
        UUID role = this.role(List.of());
        UUID group = this.group(List.of(), List.of(role));
        UUID[] sharingRoles = { this.role(List.of(role)), this.role(List.of(role)), role };
        UUID[] sharingGroups = {
            this.group(List.of(group), List.of()),
            this.group(List.of(group), List.of()),
            this.group(List.of(), List.of()),
        };
        Targets targets = this.targets();
        Map<String, Change> changes = new LinkedHashMap<>();
        Map.of(
            "a Role twice",
            list("roleIds", role, role),
            "Roles with one child",
            list("roleIds", sharingRoles),
            "no Roles",
            "\"roleIds\":[]",
            "null as Roles",
            "\"roleIds\":null"
        ).forEach((way, access) -> changes.putAll(this.roleChanges(targets, way, access)));
        Map.of(
            "a Group twice",
            list("groupIds", group, group),
            "Groups with one child",
            list("groupIds", sharingGroups),
            "no Groups",
            "\"groupIds\":[]",
            "null as Groups",
            "\"groupIds\":null"
        ).forEach((way, access) -> changes.putAll(this.changes(targets, way, access)));
        changes.put(
            "POST role with nothing",
            create("roles", "{\"code\":\"" + unique("bare") + "\",\"displayName\":\"New\"}")
        );
        changes.put(
            "PATCH role with nothing",
            new Change("PATCH", "/api/v0/roles/" + targets.role(), "{\"displayName\":\"Changed\"}")
        );

        // Act
        Map<String, String> answers = this.answers(changes, this.administrator);

        // Assert
        assertThat(answers)
            .hasSize(42)
            .allSatisfy((change, answer) -> assertThat(answer).as(change).startsWith("20"));
    }

    /// Verifies that Taskmigo keeps the rules that it sets for others.
    ///
    /// Given: every installed Statement of the Instance.
    /// Expect: a System Operator creates the same Statement under another code.
    @Tag("testcase:ACCESS-TC-0292:lyEUeKNI")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0009")
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("accepts the installed statements as new ones")
    void shouldAcceptInstalledStatementsWhenCheckedAsNew() {
        // Arrange
        List<@Nullable String> installed = this.jdbc.queryForList(
            """
            select json_build_object(
                'code', 'copy-' || id, 'effect', lower(effect), 'scope', lower(scope), 'policy', policy,
                'target', case when scope = 'UI'
                    then json_build_object('ui', json_build_object('resource', ui_resource))
                    else json_build_object('api', json_build_object('method', method, 'path', path))
                end
            )::text
            from statements
            """,
            String.class
        );
        assertThat(installed).hasSizeGreaterThan(20);

        // Act + Assert
        for (String statement : installed) {
            ResponseEntity<String> answer = this.api().send(HttpMethod.POST, "/api/v0/statements", Map.of(), statement);
            assertThat(answer.getStatusCode().value()).as("%s: %s", statement, answer.getBody()).isEqualTo(201);
        }
    }

    /// Creates somebody who may list the Roles unless a rule about the Roles of an id says otherwise.
    private UUID personWithRule(String effect, String function, UUID id) {
        String asks = "\"no-role\" in " + function + "([\"" + id + "\"])";
        List<UUID> statements = effect.equals("allow")
            ? List.of(this.statement("allow", "return !(" + asks + ");"))
            : List.of(this.statement("allow", "return true;"), this.statement("deny", "return " + asks + ";"));
        UUID role = this.role(List.of());
        this.api().roles().replaceStatements(role, statements);
        return this.user(List.of(role), List.of());
    }

    private UUID statement(String effect, String policy) {
        return this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    unique(effect),
                    null,
                    effect,
                    "request",
                    new StatementTarget(new StatementApiTarget("GET", "/api/v0/roles")),
                    policy
                )
            );
    }

    /// Verifies that the playground gives the same answer as the real request.
    ///
    /// Given: an Administrator who gives the Role to a person, once with and once without the list in the body.
    /// Expect: the playground denies the first request and allows the second, also for a made-up Administrator.
    @Tag("testcase:ACCESS-TC-0060:UVSwZdhq")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @DisplayName("predicts the refusal in the statement playground")
    void shouldPredictRefusalWhenPlaygroundHasBody() {
        // Arrange
        String path = "/api/v0/users/" + this.user(List.of(), List.of());
        String gives = roles(this.systemOperator);
        String madeUp = "{\"id\":\"" + UUID.randomUUID() + "\",\"roles\":[\"%s\"],\"groups\":[]}";
        String input = "{\"user\":\"%s\",\"assumed\":%s,\"method\":\"PATCH\",\"path\":\"" + path + "\",\"body\":%s}";
        String username = this.username(this.administrator);
        String inputs = String.join(
            ",",
            input.formatted(username, "null", gives),
            input.formatted(username, "null", "{}"),
            input.formatted("somebody", madeUp.formatted("administrator"), gives),
            input.formatted("somebody", madeUp.formatted("system-operator"), gives)
        );

        // Act
        JsonNode run = JSON.readTree(
            this.api().postJsonResponse("/api/v0/statement-playground/runs", "{\"inputs\":[" + inputs + "]}")
        ).path("data");

        // Assert
        assertThat(
            run
                .path("results")
                .valueStream()
                .map(result -> result.path("current").path("allowed").asBoolean())
                .toList()
        ).containsExactly(false, true, false, true);
    }

    /// Verifies that a long list costs no more queries than a short one, because anybody who is signed in can send it.
    ///
    /// Given: ten thousand Groups that do not exist, together with one that has the System Operator Role.
    /// Expect: somebody without any access and an Administrator are both refused after few queries.
    @Tag("testcase:ACCESS-TC-0037:tmnNciq0")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @Tag("requirement:AUTHORIZATION-BR-0009")
    @DisplayName("refuses a very long list of groups with few queries")
    void shouldRefuseWithFewQueriesWhenListOfGroupsIsLong() throws Exception {
        // Arrange
        String ids = Stream.concat(
            Stream.of(this.group(List.of(), List.of(this.systemOperator))),
            Stream.generate(UUID::randomUUID).limit(10_000)
        )
            .map(id -> "\"" + id + "\"")
            .collect(Collectors.joining(","));
        String body = named("\"groupIds\":[" + ids + "]");

        for (UUID person : List.of(this.member, this.administrator)) {
            String token = this.token(person);
            this.statistics.clear();

            // Act
            String answer = this.send(token, "POST", "/api/v0/groups", body);

            // Assert
            assertThat(answer).isEqualTo(REFUSED);
            assertThat(this.statistics.getPrepareStatementCount()).isLessThan(100);
        }
    }

    /// Lists every request that assigns access, once for each way in which the Role can come with it.
    private Map<String, Change> changes(Targets targets) {
        Map<String, UUID> roles = Map.of(
            "the Role",
            this.systemOperator,
            "a Role above it",
            this.role(List.of(this.role(List.of(this.systemOperator))))
        );
        UUID group = this.group(List.of(), List.of(this.systemOperator));
        Map<String, UUID> groups = Map.of("a Group", group, "a parent Group", this.group(List.of(group), List.of()));

        Map<String, Change> changes = new LinkedHashMap<>();
        roles.forEach((way, id) -> {
            String access = "\"roleIds\":[\"" + id + "\"]";
            changes.putAll(this.roleChanges(targets, way, access));
        });
        groups.forEach((way, id) -> changes.putAll(this.changes(targets, way, "\"groupIds\":[\"" + id + "\"]")));
        return changes;
    }

    /// Lists the requests that accept Roles as well as Groups.
    private Map<String, Change> changes(Targets targets, String way, String access) {
        String person = "{\"username\":\"%s\",\"firstName\":\"New\",\"lastName\":\"Person\",%s}";
        return Map.of(
            "POST person with " + way,
            create("users", person.formatted(unique("person"), access)),
            "PATCH person with " + way,
            new Change(
                "PATCH",
                "/api/v0/users/" + targets.person(),
                "{\"lastName\":\"Changed\"," + this.keepingGlobal(access) + "}"
            ),
            "POST group with " + way,
            create("groups", named(access)),
            "PATCH group with " + way,
            new Change("PATCH", "/api/v0/groups/" + targets.group(), renamed(access))
        );
    }

    /// Lists the requests that accept Roles.
    private Map<String, Change> roleChanges(Targets targets, String way, String access) {
        Map<String, Change> changes = new LinkedHashMap<>(this.changes(targets, way, access));
        changes.put("POST role with " + way, create("roles", named(access)));
        changes.put("PATCH role with " + way, new Change("PATCH", "/api/v0/roles/" + targets.role(), renamed(access)));
        return changes;
    }

    /// A replacement of a person's Groups always names the Global Group, which nobody can leave.
    private String keepingGlobal(String body) {
        return body.replace("\"groupIds\":[", "\"groupIds\":[\"" + this.global + "\",").replace(",]", "]");
    }

    private static Change create(String resource, String body) {
        return new Change("POST", "/api/v0/" + resource, body);
    }

    private static String named(String access) {
        return "{\"code\":\"%s\",\"displayName\":\"New\",%s}".formatted(unique("new"), access);
    }

    private static String renamed(String access) {
        return "{\"displayName\":\"Changed\"," + access + "}";
    }

    private static String list(String name, UUID... ids) {
        return "\"" + name + "\":" + JSON.writeValueAsString(ids);
    }

    private static String roles(UUID... ids) {
        return JSON.writeValueAsString(Map.of("roleIds", ids));
    }

    private Targets targets() {
        return new Targets(this.user(List.of(), List.of()), this.group(List.of(), List.of()), this.role(List.of()));
    }

    private UUID user(List<UUID> roleIds, List<UUID> groupIds) {
        return this.api()
            .users()
            .create(new CreateUserRequest(unique("person"), Set.of(), "Some", "Person", roleIds, groupIds));
    }

    private UUID group(List<UUID> groupIds, List<UUID> roleIds) {
        return this.api()
            .groups()
            .create(new CreateGroupRequest(unique("group"), null, groupIds, roleIds));
    }

    private UUID role(List<UUID> roleIds) {
        return this.api()
            .roles()
            .create(new CreateRoleRequest(unique("role"), null, roleIds));
    }

    private static String unique(String prefix) {
        return prefix + "-" + UUID.randomUUID();
    }

    /// Counts what a creation would add.
    private List<Integer> stored() {
        return Stream.of("users", "groups", "roles")
            .map(table ->
                Objects.requireNonNull(this.jdbc.queryForObject("select count(*) from " + table, Integer.class))
            )
            .toList();
    }

    private JsonNode read(String path) {
        return JSON.readTree(this.api().get(path)).path("data");
    }

    /// Returns what is assigned directly.
    private static List<UUID> assigned(JsonNode target, String kind) {
        return target
            .path(kind)
            .path("assigned")
            .valueStream()
            .map(entry -> UUID.fromString(entry.path("id").asString()))
            .toList();
    }

    private Map<String, String> answers(Map<String, Change> changes, UUID person) throws Exception {
        Map<String, String> answers = new LinkedHashMap<>();
        for (Map.Entry<String, Change> entry : changes.entrySet()) {
            Change change = entry.getValue();
            answers.put(entry.getKey(), this.send(person, change.method(), change.path(), change.body()));
        }
        return answers;
    }

    private String send(UUID person, String method, String path, String body) throws Exception {
        return this.send(this.token(person), method, path, body);
    }

    private String send(String token, String method, String path, String body) throws Exception {
        return this.send(token, method, path, body, "application/json");
    }

    /// Returns the status.
    private String send(String token, String method, String path, String body, String type) throws Exception {
        HttpResponse<Void> response = HTTP.send(
            HttpRequest.newBuilder(URI.create("http://localhost:" + this.port() + path))
                .header("Authorization", "Bearer " + token)
                .header("Content-Type", type)
                .method(method, HttpRequest.BodyPublishers.ofString(body))
                .build(),
            HttpResponse.BodyHandlers.discarding()
        );
        return Integer.toString(response.statusCode());
    }

    private String username(UUID id) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select username from users where id = ?", String.class, id)
        );
    }

    private String token(UUID id) {
        AuthenticationInfo user = this.users.findForAuthentication(this.username(id)).orElseThrow();
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer("http://localhost:" + this.port())
            .subject(user.username())
            .issuedAt(now)
            .expiresAt(now.plusSeconds(300))
            .claim("principal_type", "user")
            .claim("user_id", user.id().toString())
            .claim("principal_username", user.username())
            .claim(CredentialRevisionClaim.NAME, Long.toString(user.credentialRevision()))
            .build();
        return this.tokens.encode(JwtEncoderParameters.from(claims)).getTokenValue();
    }

    private record Change(String method, String path, String body) {}

    /// A person, a Group and a Role without any access.
    private record Targets(UUID person, UUID group, UUID role) {
        List<String> paths() {
            return List.of(
                "/api/v0/users/" + this.person,
                "/api/v0/groups/" + this.group,
                "/api/v0/roles/" + this.role
            );
        }
    }
}
