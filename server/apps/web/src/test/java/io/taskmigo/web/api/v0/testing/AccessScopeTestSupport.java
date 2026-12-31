package io.taskmigo.web.api.v0.testing;

import static org.assertj.core.api.Assertions.assertThat;

import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import io.taskmigo.web.security.CredentialRevisionClaim;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.context.ApplicationContext;
import org.springframework.core.ResolvableType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Prepares the installed access rules, two Organizations with a Project each, and people who are signed in.
///
/// Everything is asked and changed through the real API. Only Organizations and Projects are stored directly, because no
/// operation creates them yet.
public abstract class AccessScopeTestSupport extends ApiIntegrationTestSupport {

    protected static final JsonMapper JSON = JsonMapper.builder().build();
    protected static final AuditContext CONTEXT = AuditContext.system(
        "test",
        AuditExecutor.test("web-test"),
        AuditCause.test("access-scopes")
    );
    private static final HttpClient HTTP = HttpClient.newHttpClient();

    protected final JdbcTemplate jdbc;
    protected final AccessScopeProvisioningService provisioning;

    protected InstalledAccess installed;
    /// Somebody with only the installed System Operator Role.
    protected UUID operator;
    /// Somebody with only the installed Administrator Role.
    protected UUID administrator;
    protected Place instance;
    protected Place organization;
    protected Place otherOrganization;
    protected Place project;
    protected Place otherProject;

    private final AuthorizationProvisioningService authorization;
    private final GroupProvisioningService groupProvisioning;
    private final UserService users;
    private final JWKSource<SecurityContext> keys;

    protected AccessScopeTestSupport(ApplicationContext context) {
        this.jdbc = context.getBean(JdbcTemplate.class);
        this.provisioning = context.getBean(AccessScopeProvisioningService.class);
        this.authorization = context.getBean(AuthorizationProvisioningService.class);
        this.groupProvisioning = context.getBean(GroupProvisioningService.class);
        this.users = context.getBean(UserService.class);
        this.keys = context
            .<JWKSource<SecurityContext>>getBeanProvider(
                ResolvableType.forClassWithGenerics(JWKSource.class, SecurityContext.class)
            )
            .getObject();
    }

    @BeforeEach
    void preparePlaces() {
        this.installed = AuditContexts.call(CONTEXT, () ->
            InstalledAccess.install(this.authorization, this.groupProvisioning)
        );
        this.operator = this.person(this.installed.role("system-operator"));
        this.administrator = this.person(this.installed.role("administrator"));
        this.instance = new Place(AccessScope.INSTANCE, "", this.administrator);
        this.organization = this.organization("first");
        this.otherOrganization = this.organization("second");
        this.project = this.project(this.organization, "one");
        this.otherProject = this.project(this.otherOrganization, "one");
    }

    /// An access scope with the way to select it and somebody who administers it and nothing else.
    public record Place(AccessScope scope, String query, UUID administrator) {
        /// Returns the address of an operation in this access scope.
        public String at(String path) {
            return "/api/v0/" + path + this.query;
        }

        public UUID id() {
            return this.scope.id();
        }
    }

    /// The answer to one request.
    public record Answer(int status, JsonNode json, String requestId) {
        public JsonNode data() {
            return this.json.path("data");
        }

        public UUID id() {
            return UUID.fromString(this.data().path("id").asString());
        }

        /// Returns the codes of the listed items.
        public List<String> codes() {
            return this.data()
                .valueStream()
                .map(item -> item.path("code").asString())
                .toList();
        }
    }

    protected final Place organization(String key) {
        UUID id = this.storeOrganization(key);
        UUID person = this.person();
        AuditContexts.run(CONTEXT, () -> this.provisioning.setUp(id, null, List.of(person)));
        return new Place(AccessScope.organization(id), "?organizationId=" + id, person);
    }

    protected final Place project(Place organization, String key) {
        UUID id = this.storeProject(organization.id(), key);
        UUID person = this.person();
        AuditContexts.run(CONTEXT, () -> this.provisioning.setUp(organization.id(), id, List.of(person)));
        return new Place(AccessScope.project(id), organization.query() + "&projectId=" + id, person);
    }

    protected final UUID storeOrganization(String key) {
        UUID id = UUID.randomUUID();
        this.jdbc.update(
            "insert into organizations (id, organization_key, name, created_at) values (?, ?, ?, now())",
            id,
            key,
            key
        );
        return id;
    }

    protected final UUID storeProject(UUID organizationId, String key) {
        UUID id = UUID.randomUUID();
        this.jdbc.update(
            "insert into projects (id, organization_id, project_key, name, created_at) values (?, ?, ?, ?, now())",
            id,
            organizationId,
            key,
            key
        );
        this.jdbc.update(
            "insert into project_organizations (project_id, organization_id, participation_role, project_key) values (?, ?, 'OWNER', ?)",
            id,
            organizationId,
            key
        );
        return id;
    }

    /// Creates an ACTIVE person with the Roles of the Instance. Registration also adds them to the Global Group.
    protected final UUID person(UUID... roleIds) {
        return this.api()
            .users()
            .create(
                new CreateUserRequest(unique("person"), Set.of(), "Some", "Person", Arrays.asList(roleIds), List.of())
            );
    }

    protected static String unique(String prefix) {
        return prefix + "-" + UUID.randomUUID();
    }

    /// Creates a Role as its administrator, with these Statements.
    protected final UUID role(Place place, String code, UUID... statementIds) {
        UUID id = this.create(place.administrator(), place, "roles", Map.of("code", code, "displayName", code));
        if (statementIds.length > 0) {
            assertThat(this.setStatements(place.administrator(), place, id, statementIds).status()).isEqualTo(200);
        }
        return id;
    }

    protected final Answer setStatements(UUID person, Place place, UUID roleId, UUID... statementIds) {
        return this.call(
            person,
            "PATCH",
            place.at("roles/" + roleId + "/statements"),
            Map.of("statementIds", statementIds)
        );
    }

    protected final UUID group(Place place, String code, UUID... roleIds) {
        return this.create(
            place.administrator(),
            place,
            "groups",
            Map.of("code", code, "displayName", code, "roleIds", roleIds)
        );
    }

    /// Creates something and returns its identity.
    protected final UUID create(UUID person, Place place, String resource, Map<String, ?> body) {
        Answer answer = this.call(person, "POST", place.at(resource), body);
        assertThat(answer.status())
            .as(resource + " " + body + " " + answer.json())
            .isEqualTo(201);
        return answer.id();
    }

    /// Replaces the Roles that a person has in an Organization or a Project.
    protected final Answer grant(UUID by, Place place, UUID person, UUID... roleIds) {
        return this.call(by, "PATCH", place.at("grants/users/" + person), Map.of("roleIds", roleIds));
    }

    protected static Map<String, Object> request(String code, String effect, String method, String path) {
        return statement(code, effect, "request", method, path, "return true;");
    }

    protected static Map<String, Object> object(String code, String effect, String method, String path, String policy) {
        return statement(code, effect, "object", method, path, policy);
    }

    protected static Map<String, Object> delegation(String code, String effect, String policy) {
        return statement(code, effect, "delegation", "*", "/api/v0/.*", policy);
    }

    protected static Map<String, Object> statement(
        String code,
        String effect,
        String scope,
        String method,
        String path,
        String policy
    ) {
        Map<String, Object> statement = new LinkedHashMap<>();
        statement.put("code", code);
        statement.put("effect", effect);
        statement.put("scope", scope);
        statement.put("target", Map.of("api", Map.of("method", method, "path", path)));
        statement.put("policy", policy);
        return statement;
    }

    protected static Map<String, Object> applying(Map<String, Object> statement, String kind, Place... named) {
        Map<String, Object> appliesTo = new LinkedHashMap<>();
        appliesTo.put("kind", kind);
        for (Place place : named) {
            appliesTo.put(
                place.scope().type() == AccessScope.Type.PROJECT ? "projectId" : "organizationId",
                place.id()
            );
        }
        Map<String, Object> result = new LinkedHashMap<>(statement);
        result.put("appliesTo", appliesTo);
        return result;
    }

    protected final Answer get(UUID person, String path) {
        return this.call(person, "GET", path, null);
    }

    protected final Answer call(UUID person, String method, String path, @Nullable Object body) {
        return this.send(this.token(person), method, path, body);
    }

    protected final Answer send(String token, String method, String path, @Nullable Object body) {
        try {
            HttpResponse<String> response = HTTP.send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + this.port() + path))
                    .header("Authorization", "Bearer " + token)
                    .header("Content-Type", "application/json")
                    .method(
                        method,
                        body == null
                            ? HttpRequest.BodyPublishers.noBody()
                            : HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body))
                    )
                    .build(),
                HttpResponse.BodyHandlers.ofString()
            );
            String content = response.body();
            return new Answer(
                response.statusCode(),
                JSON.readTree(content.isBlank() ? "{}" : content),
                response.headers().firstValue("X-Request-Id").orElse("")
            );
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }

    protected final String username(UUID id) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject("select username from users where id = ?", String.class, id)
        );
    }

    /// Signs somebody in.
    protected final String token(UUID id) {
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
        return new NimbusJwtEncoder(this.keys).encode(JwtEncoderParameters.from(claims)).getTokenValue();
    }

    /// Returns the whole stored access rules and grants, to prove that a refused request changed nothing.
    protected final List<@Nullable String> stored() {
        return this.jdbc.queryForList(
            """
            select 'role ' || t::text from roles t
            union all select 'group ' || t::text from groups t
            union all select 'statement ' || t::text from statements t
            union all select 'role child ' || t::text from role_hierarchy t
            union all select 'group child ' || t::text from group_hierarchy t
            union all select 'role statement ' || t::text from role_statements t
            union all select 'role binding ' || t::text from subject_role_bindings t
            union all select 'member ' || t::text from group_members t
            order by 1
            """,
            String.class
        );
    }
}
