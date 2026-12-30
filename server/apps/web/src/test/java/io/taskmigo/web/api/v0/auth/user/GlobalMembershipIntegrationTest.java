package io.taskmigo.web.api.v0.auth.user;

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
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Proves through the real API, with the installed Global Group and Basic User Role, that nobody leaves Global.
///
/// The shared client is signed in as a System Operator.
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/people")
class GlobalMembershipIntegrationTest extends ApiIntegrationTestSupport {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final HttpClient HTTP = HttpClient.newHttpClient();

    private final AuthorizationProvisioningService authorization;
    private final GroupProvisioningService groupProvisioning;
    private final UserService users;
    private final JdbcTemplate jdbc;
    private final NimbusJwtEncoder tokens;

    private UUID global = new UUID(0, 0);
    private UUID basicUser = new UUID(0, 0);

    GlobalMembershipIntegrationTest(
        AuthorizationProvisioningService authorization,
        GroupProvisioningService groupProvisioning,
        UserService users,
        JdbcTemplate jdbc,
        JWKSource<SecurityContext> keys
    ) {
        this.authorization = authorization;
        this.groupProvisioning = groupProvisioning;
        this.users = users;
        this.jdbc = jdbc;
        this.tokens = new NimbusJwtEncoder(keys);
    }

    @BeforeEach
    void installDefaults() {
        InstalledAccess installed = AuditContexts.call(
            AuditContext.system("test", AuditExecutor.test("web-test"), AuditCause.test("installed-access")),
            () -> InstalledAccess.install(this.authorization, this.groupProvisioning)
        );
        this.global = installed.group("global");
        this.basicUser = installed.role("basic-user");
    }

    /// Given: the installed Groups and one that was created.
    /// Expect: the lookup of Add person is answered and names Global as mandatory.
    @Tag("testcase:PEOPLE-TC-0077:dK4ktYYL")
    @Tag("requirement:USER-UI-0001")
    @Tag("requirement:USER-BR-0005")
    @Test
    @DisplayName("answers the lookup of the groups everyone belongs to")
    void shouldListMandatoryGroupWhenFilteredByManaged() throws Exception {
        UUID created = this.group();

        String body = this.api().get("/api/v0/groups?page=1&pageSize=100&filterBy=object.managed == true");

        JsonNode groups = JSON.readTree(body).path("data");
        assertThat(ids(groups)).contains(this.global).doesNotContain(created);
        assertThat(groups.valueStream().filter(group -> group.path("mandatory").asBoolean()))
            .extracting(group -> group.path("id").asString())
            .containsExactly(this.global.toString());
    }

    /// Given: registrations that select nothing, another Group, or Global itself.
    /// Expect: one membership of Global, Basic User only inherited, and an audit entry that names every Group.
    @Tag("testcase:PEOPLE-TC-0063:kEAi-Giw")
    @Tag("testcase:PEOPLE-TC-0065:QHZjuiOt")
    @Tag("requirement:USER-BR-0005")
    @Test
    @DisplayName("adds every new user to global exactly once")
    void shouldJoinGlobalWhenUserIsRegistered() {
        UUID other = this.group();
        List<List<UUID>> selections = List.of(List.of(), List.of(other), List.of(this.global));

        for (List<UUID> selection : selections) {
            UUID user = this.register(List.of(), selection);

            assertThat(this.memberships(user, this.global)).isOne();
            JsonNode detail = this.read(user);
            assertThat(ids(detail.path("groups").path("assigned"))).contains(this.global);
            assertThat(ids(detail.path("roles").path("assigned"))).isEmpty();
            assertThat(ids(detail.path("roles").path("inherited"))).containsExactly(this.basicUser);
            assertThat(
                this.jdbc.queryForObject(
                    "select changes_json::text from audit_logs where entity_id::text = ?",
                    String.class,
                    user.toString()
                )
            ).contains(this.global.toString());
        }
    }

    /// Given: a manager who may register people and has no Delegation Allow.
    /// Expect: the registration succeeds, because Basic User through Global is not given by the manager.
    @Tag("testcase:PEOPLE-TC-0075:JJf45g9O")
    @Tag("requirement:USER-BR-0005")
    @Tag("requirement:AUTHORIZATION-BR-0036")
    @Test
    @DisplayName("needs no delegation for the access every user has")
    void shouldRegisterWhenManagerHasNoDelegation() throws Exception {
        UUID statement = this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    "register-" + UUID.randomUUID(),
                    null,
                    "allow",
                    "request",
                    new StatementTarget(new StatementApiTarget("POST", "/api/v0/users")),
                    "return true;"
                )
            );
        UUID role = this.api()
            .roles()
            .create(new CreateRoleRequest("registrar-" + UUID.randomUUID(), null, Set.of()));
        this.api().roles().replaceStatements(role, List.of(statement));
        UUID manager = this.register(List.of(role), List.of());
        String username = "registered-" + UUID.randomUUID();

        String status = this.send(
            manager,
            "POST",
            "/api/v0/users",
            "{\"username\":\"%s\",\"firstName\":\"New\",\"lastName\":\"Person\"}".formatted(username)
        );

        assertThat(status).isEqualTo("201");
    }

    /// Given: a member of Global and a replacement list without it, asked by a System Operator.
    /// Expect: a conflict, and the memberships and the name stay.
    @Tag("testcase:PEOPLE-TC-0066:j5kOiwD5")
    @Tag("requirement:USER-BR-0005")
    @Test
    @DisplayName("refuses a group list that leaves out global")
    void shouldRefuseUpdateWhenGlobalIsLeftOut() throws Exception {
        UUID other = this.group();
        UUID replacement = this.group();
        UUID user = this.register(List.of(), List.of(other));
        UUID operator = this.operator();

        for (String groups : List.of("", "\"" + replacement + "\"")) {
            String status = this.send(
                operator,
                "PATCH",
                "/api/v0/users/" + user,
                "{\"lastName\":\"Changed\",\"groupIds\":[" + groups + "]}"
            );

            assertThat(status).isEqualTo("409");
        }
        JsonNode detail = this.read(user);
        assertThat(ids(detail.path("groups").path("assigned"))).containsExactlyInAnyOrder(this.global, other);
        assertThat(detail.path("lastName").asString()).isEqualTo("Person");
    }

    /// Given: a person with a direct Basic User Role and another Group.
    /// Expect: replacing both keeps Global and the inherited Basic User.
    @Tag("testcase:PEOPLE-TC-0067:neQMTo6F")
    @Tag("requirement:USER-BR-0005")
    @Test
    @DisplayName("keeps global and basic user when other assignments change")
    void shouldKeepGlobalWhenOtherAssignmentsAreReplaced() {
        UUID replacement = this.group();
        UUID user = this.register(List.of(this.basicUser), List.of(this.group()));

        this.api().patchJson(
            "/api/v0/users/" + user,
            "{\"roleIds\":[],\"groupIds\":[\"%s\",\"%s\"]}".formatted(this.global, replacement)
        );

        JsonNode detail = this.read(user);
        assertThat(ids(detail.path("groups").path("assigned"))).containsExactlyInAnyOrder(this.global, replacement);
        assertThat(ids(detail.path("roles").path("inherited"))).containsExactly(this.basicUser);
    }

    /// Given: a member of Global.
    /// Expect: deleting the person works and ends every membership, also the one in Global.
    @Tag("testcase:PEOPLE-TC-0070:Bcj_jNc3")
    @Tag("requirement:USER-RETENTION-FR-0002")
    @Test
    @DisplayName("still deletes a member of global")
    void shouldDeleteUserWhenUserBelongsToGlobal() {
        UUID user = this.register(List.of(), List.of());

        this.api().users().delete(user);

        assertThat(this.memberships(user, this.global)).isZero();
    }

    /// Given: a System Operator.
    /// Expect: every change and the deletion of Global are refused.
    @Tag("testcase:PEOPLE-TC-0071:dS2M2KKY")
    @Tag("requirement:GROUP-FR-0003")
    @Test
    @DisplayName("refuses every change of global")
    void shouldRefuseChangeWhenGroupIsGlobal() throws Exception {
        UUID operator = this.operator();
        String path = "/api/v0/groups/" + this.global;

        for (String body : List.of(
            "{\"displayName\":\"Changed\"}",
            "{\"description\":\"Changed\"}",
            "{\"roleIds\":[]}",
            "{\"groupIds\":[\"" + this.group() + "\"]}"
        )) {
            assertThat(this.send(operator, "PATCH", path, body))
                .as(body)
                .isEqualTo("409");
        }
        assertThat(this.send(operator, "DELETE", path, "")).isEqualTo("409");
    }

    /// Given: a custom Group with Global as its child.
    /// Expect: the assignment of the child can be removed, because only the membership of a User cannot.
    @Tag("requirement:USER-BR-0005")
    @Test
    @DisplayName("marks only a membership of global as mandatory")
    void shouldNotMarkChildGroupAsMandatory() {
        UUID parent = this.api()
            .groups()
            .create(new CreateGroupRequest("parent-" + UUID.randomUUID(), null, Set.of(this.global), Set.of()));

        JsonNode detail = JSON.readTree(this.api().get("/api/v0/groups/" + parent)).path("data");

        assertThat(detail.path("groups").path("assigned").path(0).path("mandatory").asBoolean()).isFalse();
        UUID user = this.register(List.of(), List.of());
        assertThat(this.read(user).path("groups").path("assigned").path(0).path("mandatory").asBoolean()).isTrue();
    }

    private UUID operator() {
        UUID role = this.jdbc.queryForObject("select id from roles where code = 'system-operator'", UUID.class);
        return this.register(List.of(Objects.requireNonNull(role)), List.of());
    }

    private UUID register(List<UUID> roleIds, List<UUID> groupIds) {
        String name = "member-" + UUID.randomUUID();
        return this.api()
            .users()
            .create(new CreateUserRequest(name, Set.of(), "Some", "Person", roleIds, groupIds));
    }

    private UUID group() {
        return this.api()
            .groups()
            .create(new CreateGroupRequest("group-" + UUID.randomUUID(), null, Set.of(), Set.of()));
    }

    private int memberships(UUID user, UUID group) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select count(*) from group_members where user_id = ? and group_id = ?",
                Integer.class,
                user,
                group
            )
        );
    }

    private JsonNode read(UUID user) {
        return JSON.readTree(this.api().get("/api/v0/users/" + user)).path("data");
    }

    private static List<UUID> ids(JsonNode entries) {
        return entries
            .valueStream()
            .map(entry -> UUID.fromString(entry.path("id").asString()))
            .toList();
    }

    /// Returns the status of a request made by that person.
    private String send(UUID person, String method, String path, String body) throws Exception {
        HttpResponse<Void> response = HTTP.send(
            HttpRequest.newBuilder(URI.create("http://localhost:" + this.port() + path))
                .header("Authorization", "Bearer " + this.token(person))
                .header("Content-Type", "application/json")
                .method(method, HttpRequest.BodyPublishers.ofString(body))
                .build(),
            HttpResponse.BodyHandlers.discarding()
        );
        return Integer.toString(response.statusCode());
    }

    private String token(UUID id) {
        String username = this.jdbc.queryForObject("select username from users where id = ?", String.class, id);
        AuthenticationInfo user = this.users.findForAuthentication(Objects.requireNonNull(username)).orElseThrow();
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
}
