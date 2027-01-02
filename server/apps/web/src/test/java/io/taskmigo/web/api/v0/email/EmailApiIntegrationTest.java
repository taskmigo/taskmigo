package io.taskmigo.web.api.v0.email;

import static org.assertj.core.api.Assertions.assertThat;

import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import io.taskmigo.RabbitTestConfiguration;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.email.delivery.application.api.EmailDispatchService;
import io.taskmigo.email.delivery.application.api.EmailTransmission;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.application.api.UserRetentionService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.InstalledAccess;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateRoleRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateUserRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import io.taskmigo.web.security.CredentialRevisionClaim;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.NullMarked;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// The email API with the Statements that the product installs.
///
/// Nothing consumes from the broker, so a test is accepted and waits, as it does while the Worker is down. Claiming it
/// here does what the Worker does.
@NullMarked
@Tag("feature/email")
@TestPropertySource(properties = { "taskmigo.secrets.active-key=test:MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" })
class EmailApiIntegrationTest extends ApiIntegrationTestSupport {

    private static final String CONFIGURATION = "/api/v0/email/configuration";
    private static final String TEST = "/api/v0/email/test";
    private static final AuditContext CONTEXT = AuditContext.system(
        "test",
        AuditExecutor.test("web-test"),
        AuditCause.test("email")
    );
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final HttpClient HTTP = HttpClient.newHttpClient();

    private final AuthorizationProvisioningService authorization;
    private final GroupProvisioningService groups;
    private final UserService users;
    private final UserRetentionService retention;
    private final EmailDispatchService dispatch;
    private final JdbcTemplate jdbc;
    private final NimbusJwtEncoder tokens;

    private @Nullable InstalledAccess installed;
    private UUID operator = new UUID(0, 0);

    EmailApiIntegrationTest(
        AuthorizationProvisioningService authorization,
        GroupProvisioningService groups,
        UserService users,
        UserRetentionService retention,
        EmailDispatchService dispatch,
        JdbcTemplate jdbc,
        JWKSource<SecurityContext> keys
    ) {
        this.authorization = authorization;
        this.groups = groups;
        this.users = users;
        this.retention = retention;
        this.dispatch = dispatch;
        this.jdbc = jdbc;
        this.tokens = new NimbusJwtEncoder(keys);
    }

    @BeforeEach
    void install() {
        InstalledAccess access = AuditContexts.call(CONTEXT, () ->
            InstalledAccess.install(this.authorization, this.groups)
        );
        this.installed = access;
        this.operator = this.user(access.role("system-operator"));
    }

    /**
     * Verifies who may use the email operations.
     *
     * Given: the installed Administrator, a Role of the customer with explicit Allows, and somebody with no Role.
     * Expect: every operation is refused to each of them and nothing is stored.
     */
    @Test
    @Tag("requirement:EMAIL-BR-0001")
    @DisplayName("refuses everyone who is not a System Operator")
    void shouldRefuseEveryOperationWhenActorIsNoSystemOperator() throws Exception {
        // Arrange
        UUID request = this.statement("request", "*", "/api/v0/email(/.*)?", "return true;");
        UUID object = this.statement("object", "*", "/api/v0/email(/.*)?", "true");
        UUID custom = this.api()
            .roles()
            .create(new CreateRoleRequest(unique("mailer"), null, List.of()));
        this.api().roles().replaceStatements(custom, List.of(request, object));
        List<UUID> others = List.of(this.user(this.installed().role("administrator")), this.user(custom), this.user());

        for (UUID person : others) {
            // Act
            List<Integer> answers = List.of(
                this.send(person, "GET", CONFIGURATION, "").statusCode(),
                this.send(person, "PUT", CONFIGURATION, server(0, "smtp.example.com", null)).statusCode(),
                this.send(person, "DELETE", CONFIGURATION + "?version=0", "").statusCode(),
                this.send(person, "GET", TEST, "").statusCode(),
                this.send(person, "POST", TEST, test(0)).statusCode()
            );

            // Assert
            assertThat(answers).containsOnly(403);
        }
        assertThat(this.jdbc.queryForObject("select version from email_server_configuration", Long.class)).isZero();
    }

    /**
     * Verifies that the password can be set and never read, and stays with its destination.
     *
     * Given: a System Operator who saves a server with a password.
     * Expect: no answer holds the password, the database holds it only encrypted, another host requires it again, a
     * stale version is refused, and audit events hold neither addresses nor the password.
     */
    @Test
    @Tag("requirement:EMAIL-BR-0005")
    @Tag("requirement:EMAIL-FR-0001")
    @DisplayName("stores the password encrypted and never answers it")
    void shouldNeverAnswerPasswordWhenServerIsSaved() throws Exception {
        // Act
        HttpResponse<String> saved = this.send(
            this.operator,
            "PUT",
            CONFIGURATION,
            server(0, "smtp.example.com", "very-secret")
        );
        HttpResponse<String> read = this.send(this.operator, "GET", CONFIGURATION, "");
        HttpResponse<String> moved = this.send(this.operator, "PUT", CONFIGURATION, server(1, "other.example.com", ""));
        HttpResponse<String> stale = this.send(this.operator, "PUT", CONFIGURATION, server(0, "smtp.example.com", "x"));
        HttpResponse<String> unusable = this.send(this.operator, "PUT", CONFIGURATION, server(1, "not a host", "x"));

        HttpResponse<String> unencrypted = this.send(
            this.operator,
            "PUT",
            CONFIGURATION,
            server(1, "smtp.example.com", "x").replace("STARTTLS", "NONE")
        );

        // Assert
        assertThat(unencrypted.statusCode()).as(unencrypted.body()).isEqualTo(422);
        assertThat(unencrypted.body()).contains("EMAIL_INVALID_TRANSPORT").contains("\"transport\"");
        assertThat(saved.statusCode()).as(saved.body()).isEqualTo(200);
        assertThat(saved.body() + read.body()).doesNotContain("very-secret");
        assertThat(data(read).path("server").path("passwordSet").asBoolean()).isTrue();
        assertThat(data(read).path("permissions").path("change").asBoolean()).isTrue();
        assertThat(moved.statusCode()).isEqualTo(422);
        assertThat(moved.body()).contains("EMAIL_PASSWORD_REQUIRED");
        assertThat(stale.statusCode()).isEqualTo(409);
        assertThat(unusable.statusCode()).isEqualTo(422);
        assertThat(unusable.body()).contains("EMAIL_INVALID_HOST");
        byte[] stored = Objects.requireNonNull(
            this.jdbc.queryForObject("select secret_ciphertext from email_server_configuration", byte[].class)
        );
        assertThat(new String(stored, StandardCharsets.ISO_8859_1)).doesNotContain("very-secret");
        assertThat(this.auditText()).doesNotContain("very-secret").doesNotContain("@example.com");
    }

    /**
     * Verifies the life of a test email before it is sent.
     *
     * Given: a saved server and no Worker.
     * Expect: a test waits, a newer one cancels it, a change of the server cancels the waiting one, and the sixth test
     * within ten minutes is refused.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0003")
    @Tag("requirement:EMAIL-FR-0004")
    @DisplayName("keeps one waiting test and limits how many are accepted")
    void shouldKeepOneWaitingTestWhenTestsAreRequested() throws Exception {
        // Arrange
        this.send(this.operator, "PUT", CONFIGURATION, server(0, "smtp.example.com", null));

        // Act
        UUID first = this.requestTest(1);
        UUID second = this.requestTest(1);
        this.send(this.operator, "PUT", CONFIGURATION, server(1, "other.example.com", null));
        String changed = this.state(second);
        for (int accepted = 3; accepted <= 5; accepted++) {
            this.requestTest(2);
        }
        HttpResponse<String> sixth = this.send(this.operator, "POST", TEST, test(2));

        // Assert
        assertThat(this.state(first)).isEqualTo("CANCELLED superseded");
        assertThat(changed).isEqualTo("CANCELLED configuration_changed");
        assertThat(sixth.statusCode()).isEqualTo(429);
        assertThat(sixth.body()).contains("EMAIL_TOO_MANY_TESTS");
    }

    /**
     * Verifies that an outage of the broker refuses no request that still arrives.
     *
     * Given: a saved server, and RabbitMQ stopped.
     * Expect: a test is accepted and stored.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("accepts and stores a test while RabbitMQ is down")
    void shouldStoreTestWhenBrokerIsDown() throws Exception {
        // Arrange
        this.send(this.operator, "PUT", CONFIGURATION, server(0, "smtp.example.com", null));
        RabbitTestConfiguration.control("stop_app");

        // Act
        UUID requested;
        try {
            requested = this.requestTest(1);
        } finally {
            RabbitTestConfiguration.control("start_app");
        }

        // Assert
        assertThat(this.state(requested)).startsWith("QUEUED");
    }

    /**
     * Verifies what the Worker prepares, and that a requester who lost the permission gets nothing sent.
     *
     * Given: two waiting tests, one after the other.
     * Expect: the first claim prepares the message in the requester's language; after the Role is taken away, the
     * next claim cancels the test.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0004")
    @DisplayName("cancels a test at claim when the requester may no longer send it")
    void shouldCancelAtClaimWhenRequesterLostPermission() throws Exception {
        // Arrange
        this.send(this.operator, "PUT", CONFIGURATION, server(0, "smtp.example.com", "very-secret"));
        UUID allowed = this.requestTest(1);

        // Act
        Optional<EmailTransmission> prepared = this.dispatch.claim(allowed, 1);
        this.jdbc.update(
            "update email_deliveries set state = 'SENT', finished_at = now(), sending_at = null where id = ?",
            allowed
        );
        UUID refused = this.requestTest(1);
        this.api().patchJson("/api/v0/users/" + this.operator, "{\"roleIds\":[]}");
        Optional<EmailTransmission> nothing = this.dispatch.claim(refused, 1);

        // Assert
        assertThat(prepared).hasValueSatisfying(mail -> {
            assertThat(mail.subject()).isEqualTo("Taskmigo test email");
            assertThat(mail.text()).startsWith("This is a test message from Taskmigo, requested at ");
            assertThat(mail.password()).isEqualTo("very-secret");
        });
        assertThat(nothing).isEmpty();
        assertThat(this.state(refused)).isEqualTo("CANCELLED requester_not_allowed");
    }

    /**
     * Verifies that a deleted person leaves no address behind.
     *
     * Given: a waiting test of a System Operator.
     * Expect: tombstoning the operator cancels it, erases its address and clears the last test.
     */
    @Test
    @Tag("requirement:EMAIL-FR-0008")
    @DisplayName("erases the mail data of a tombstoned requester")
    void shouldEraseAddressesWhenRequesterIsTombstoned() throws Exception {
        // Arrange
        this.send(this.operator, "PUT", CONFIGURATION, server(0, "smtp.example.com", null));
        UUID waiting = this.requestTest(1);
        this.api().users().delete(this.operator);

        // Act
        AuditContexts.call(CONTEXT, () -> this.retention.purgeExpiredUsers(Instant.now().plus(Duration.ofDays(400))));

        // Assert
        assertThat(this.state(waiting)).isEqualTo("CANCELLED account_erased");
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from email_deliveries where recipient_address is not null",
                Integer.class
            )
        ).isZero();
        assertThat(
            this.jdbc.queryForObject(
                "select count(*) from email_last_test where delivery_id is not null",
                Integer.class
            )
        ).isZero();
    }

    private InstalledAccess installed() {
        return Objects.requireNonNull(this.installed);
    }

    private UUID user(UUID... roles) {
        String username = unique("person");
        return this.api()
            .users()
            .create(
                new CreateUserRequest(
                    username,
                    Set.of(username + "@example.com"),
                    "Some",
                    "Person",
                    List.of(roles),
                    List.of(this.installed().group("global"))
                )
            );
    }

    private UUID statement(String scope, String method, String path, String policy) {
        return this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    unique("email"),
                    null,
                    "allow",
                    scope,
                    new StatementTarget(new StatementApiTarget(method, path)),
                    policy
                )
            );
    }

    private UUID requestTest(long version) throws IOException, InterruptedException {
        HttpResponse<String> response = this.send(this.operator, "POST", TEST, test(version));
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return UUID.fromString(data(response).path("id").asString());
    }

    private String state(UUID delivery) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select concat_ws(' ', state, reason) from email_deliveries where id = ?",
                String.class,
                delivery
            )
        );
    }

    private String auditText() {
        return String.join(
            "\n",
            this.jdbc
                .queryForList("select changes_json from audit_logs where entity_type like 'email%'", String.class)
                .stream()
                .map(Objects::requireNonNull)
                .toList()
        );
    }

    /// A server with a user name when `password` is given or empty, and none without one.
    private static String server(long version, String host, @Nullable String password) {
        String authentication = password == null ? "" : ",\"username\":\"mailer\",\"password\":\"" + password + "\"";
        return """
        {"version":%d,"host":"%s","port":587,"transport":"STARTTLS","senderName":"Taskmigo",
         "senderEmail":"no-reply@example.com"%s}
        """.formatted(version, host, authentication);
    }

    private static String test(long version) {
        return "{\"version\":%d,\"recipientEmail\":\"operator@example.com\"}".formatted(version);
    }

    private static JsonNode data(HttpResponse<String> response) {
        return JSON.readTree(response.body()).path("data");
    }

    private static String unique(String prefix) {
        return prefix + "-" + UUID.randomUUID();
    }

    private HttpResponse<String> send(UUID person, String method, String path, String body)
        throws IOException, InterruptedException
    {
        return HTTP.send(
            HttpRequest.newBuilder(URI.create("http://localhost:" + this.port() + path))
                .header("Authorization", "Bearer " + this.token(person))
                .header("Content-Type", "application/json")
                .method(method, HttpRequest.BodyPublishers.ofString(body))
                .build(),
            HttpResponse.BodyHandlers.ofString()
        );
    }

    private String token(UUID id) {
        String username = Objects.requireNonNull(
            this.jdbc.queryForObject("select username from users where id = ?", String.class, id)
        );
        AuthenticationInfo user = this.users.findForAuthentication(username).orElseThrow();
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
