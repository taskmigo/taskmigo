package io.taskmigo.web.oauth;

import static org.assertj.core.api.Assertions.assertThat;

import io.micrometer.core.instrument.MeterRegistry;
import io.taskmigo.RabbitTestConfiguration;
import io.taskmigo.TaskmigoApplication;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.identity.provisioning.application.api.IdentityProvisioningService;
import io.taskmigo.identity.user.application.api.UserSessionLifecycleService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.security.session.UserSessionPrincipal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.data.redis.autoconfigure.DataRedisConnectionDetails;
import org.springframework.boot.web.server.servlet.context.ServletWebServerApplicationContext;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.ClientAuthenticationMethod;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2RefreshToken;
import org.springframework.security.oauth2.server.authorization.OAuth2Authorization;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationService;
import org.springframework.security.oauth2.server.authorization.client.JdbcRegisteredClientRepository;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;
import org.springframework.security.oauth2.server.authorization.settings.TokenSettings;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;

/// Races real refresh grants on two Web instances. The persisted User row lock is the barrier: a request that reaches
/// its protected write blocks there, so every interleaving is chosen by the test instead of by timing.
@Tag("feature/authentication")
@Tag("feature/people")
class RefreshGrantConcurrencyIntegrationTest extends ApiIntegrationTestSupport {

    private static final Pattern REFRESH_TOKEN = Pattern.compile("\"refresh_token\":\"([^\"]+)\"");

    private final HttpClient http = HttpClient.newHttpClient();
    private final JdbcTemplate jdbc;
    private final IdentityProvisioningService provisioning;
    private final UserSessionLifecycleService lifecycle;
    private final JdbcRegisteredClientRepository clients;
    private final OAuth2AuthorizationService authorizations;
    private final PostgreSQLContainer postgres;
    private final StringRedisTemplate redis;
    private final MeterRegistry meters;
    private final DataRedisConnectionDetails redisConnection;

    RefreshGrantConcurrencyIntegrationTest(
        JdbcTemplate jdbc,
        IdentityProvisioningService provisioning,
        UserSessionLifecycleService lifecycle,
        JdbcRegisteredClientRepository clients,
        OAuth2AuthorizationService authorizations,
        PostgreSQLContainer postgres,
        StringRedisTemplate redis,
        MeterRegistry meters,
        DataRedisConnectionDetails redisConnection
    ) {
        this.jdbc = jdbc;
        this.provisioning = provisioning;
        this.lifecycle = lifecycle;
        this.clients = clients;
        this.authorizations = authorizations;
        this.postgres = postgres;
        this.redis = redis;
        this.meters = meters;
        this.redisConnection = redisConnection;
    }

    @BeforeEach
    void registerClients() {
        this.registerClient("refresh-test");
        this.registerClient("other-client");
    }

    /// Verifies that one refresh token yields one successor when two Web instances receive it together.
    /// Given: R0 sent to two Web instances while the first is held at its protected write.
    /// Expect: one HTTP 200, one invalid_grant, and the persisted token is the successor that was returned.
    @Test
    @DisplayName("rotates a refresh token once when two Web instances receive it together")
    void shouldRotateOnceWhenTwoInstancesReceiveTheSameToken() throws Exception {
        // Arrange
        Grant grant = this.grant(this.createUser());
        try (var second = this.startInstance(); var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            UserLock lock = this.lockUser(grant.user());
            // Act
            var winner = executor.submit(() -> this.refresh(this.port(), grant.token()));
            this.awaitBlockedWrites(1);
            var waiter = executor.submit(() -> this.refresh(portOf(second), grant.token()));
            lock.release();
            HttpResponse<String> rotated = winner.get(20, TimeUnit.SECONDS);
            HttpResponse<String> rejected = waiter.get(20, TimeUnit.SECONDS);
            // Assert
            assertThat(rotated.statusCode()).isEqualTo(200);
            assertInvalidGrant(rejected);
            assertThat(this.persistedToken(grant)).isEqualTo(refreshToken(rotated)).isNotEqualTo(grant.token());
        }
    }

    /// Verifies that PostgreSQL enforces single consumption without the distributed lock.
    /// Given: two Web instances that both validated R0 and wait at the protected write because the first lock vanished,
    /// as after an expired lease or a Redis failover.
    /// Expect: one HTTP 200, one invalid_grant, and no conflicting successor.
    @Test
    @DisplayName("commits one successor when the distributed lock is lost")
    void shouldCommitOneSuccessorWhenLockIsLost() throws Exception {
        // Arrange
        Grant grant = this.grant(this.createUser());
        try (var second = this.startInstance(); var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var registries = List.of(this.meters, second.getBean(MeterRegistry.class));
            long superseded = count(registries, "taskmigo.oauth.refresh", "superseded");
            UserLock lock = this.lockUser(grant.user());
            // Act
            var first = executor.submit(() -> this.refresh(this.port(), grant.token()));
            this.awaitBlockedWrites(1);
            this.dropLocks();
            var competing = executor.submit(() -> this.refresh(portOf(second), grant.token()));
            this.awaitBlockedWrites(2);
            lock.release();
            var responses = List.of(first.get(20, TimeUnit.SECONDS), competing.get(20, TimeUnit.SECONDS));
            // Assert
            assertThat(responses).extracting(HttpResponse::statusCode).containsExactlyInAnyOrder(200, 400);
            var rotated = responses
                .stream()
                .filter(response -> response.statusCode() == 200)
                .findFirst()
                .orElseThrow();
            assertThat(this.persistedToken(grant)).isEqualTo(refreshToken(rotated));
            assertThat(count(registries, "taskmigo.oauth.refresh", "superseded")).isEqualTo(superseded + 1);
        }
    }

    /// Verifies replay and client binding after a rotation.
    /// Given: R0 already rotated to R1.
    /// Expect: R0 and another client's use of R1 are invalid_grant, R1 stays persisted, and its owner can use it.
    @Test
    @DisplayName("rejects replayed and foreign refresh tokens without disturbing the grant")
    void shouldRejectTokenWhenItIsReplayedOrPresentedByAnotherClient() throws Exception {
        // Arrange
        Grant grant = this.grant(this.createUser());
        String successor = refreshToken(this.refresh(this.port(), grant.token()));
        // Act
        HttpResponse<String> replayed = this.refresh(this.port(), grant.token());
        HttpResponse<String> foreign = this.refresh(this.port(), "other-client", successor);
        // Assert
        assertInvalidGrant(replayed);
        assertInvalidGrant(foreign);
        assertThat(this.persistedToken(grant)).isEqualTo(successor);
        assertThat(this.refresh(this.port(), successor).statusCode()).isEqualTo(200);
    }

    /// Verifies that User deletion wins over a refresh that is already in flight.
    /// Given: a refresh waiting at its protected write while the User's lifecycle row is locked, then deleted.
    /// Expect: invalid_grant and no recreated authorization.
    @Tag("testcase:PEOPLE-TC-0034:VMk5iEtM")
    @Test
    @DisplayName("does not recreate a grant when the User is deleted during a refresh")
    void shouldRejectRotationWhenUserIsDeletedDuringRefresh() throws Exception {
        // Arrange
        Grant grant = this.grant(this.createUser());
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            UserLock lock = this.lockUser(grant.user(), () -> this.deleteUser(grant.user()));
            // Act
            var refresh = executor.submit(() -> this.refresh(this.port(), grant.token()));
            this.awaitBlockedWrites(1);
            lock.release();
            // Assert
            assertInvalidGrant(refresh.get(20, TimeUnit.SECONDS));
        }
        assertThat(this.authorizations.findById(grant.id())).isNull();
    }

    /// Verifies that sessions of one User do not wait for each other.
    /// Given: one of two grants of the same User whose lock is owned elsewhere.
    /// Expect: the busy grant is temporarily unavailable, and the other grant rotates.
    @Test
    @DisplayName("keeps two sessions of one User independent")
    void shouldRotateOtherGrantWhenOneGrantIsBusy() throws Exception {
        // Arrange
        ManagedUser user = this.createUser();
        Grant busy = this.grant(user);
        Grant independent = this.grant(user);
        String lock = "taskmigo:web:lock:refresh-grant:" + busy.id();
        this.redis.opsForValue().set(lock, "another-instance", Duration.ofSeconds(30));
        // Act
        HttpResponse<String> rotated = this.refresh(this.port(), independent.token());
        HttpResponse<String> unavailable = this.refresh(this.port(), busy.token());
        // Assert
        assertThat(rotated.statusCode()).isEqualTo(200);
        assertTemporarilyUnavailable(unavailable);
        assertThat(this.redis.opsForValue().get(lock)).isEqualTo("another-instance");
        this.redis.delete(lock);
        assertThat(this.refresh(this.port(), busy.token()).statusCode()).isEqualTo(200);
    }

    /// Verifies that a Redis outage never leads to an uncoordinated rotation.
    /// Given: a Web instance configured with an unreachable Redis server.
    /// Expect: HTTP 503 temporarily_unavailable, and R0 is still valid on a healthy instance.
    @Test
    @DisplayName("reports a temporary failure and keeps the token when Redis is unreachable")
    void shouldKeepTokenWhenRedisIsUnreachable() throws Exception {
        // Arrange
        Grant grant = this.grant(this.createUser());
        try (var isolated = this.startInstance(1)) {
            // Act
            HttpResponse<String> response = this.refresh(portOf(isolated), grant.token());
            // Assert
            assertTemporarilyUnavailable(response);
        }
        assertThat(this.persistedToken(grant)).isEqualTo(grant.token());
        assertThat(this.refresh(this.port(), grant.token()).statusCode()).isEqualTo(200);
    }

    /// Verifies recovery from a planned Redis switchover without a restart.
    /// Given: a Web instance connected to a primary that is demoted while its connections stay open, and an address that
    /// now leads to the promoted replica.
    /// Expect: the next refresh rotates on the new primary within ten seconds and is never answered with invalid_grant.
    @Test
    @DisplayName("continues on the new primary after a Redis switchover")
    void shouldRotateWhenRedisPrimaryIsDemoted() throws Exception {
        // Arrange
        Grant grant = this.grant(this.createUser());
        try (
            var primary = new GenericContainer<>("redis:8.8.6-alpine");
            var replica = new GenericContainer<>("redis:8.8.6-alpine")
        ) {
            primary.withExposedPorts(6379).start();
            replica.withExposedPorts(6379).start();
            try (
                var endpoint = new MovableEndpoint(primary.getMappedPort(6379));
                var instance = this.startInstance(endpoint.port())
            ) {
                String current = refreshToken(this.refresh(portOf(instance), grant.token()));
                // Act
                endpoint.moveTo(replica.getMappedPort(6379));
                // Any upstream makes the server a read-only replica; it does not have to be reachable.
                primary.execInContainer("redis-cli", "REPLICAOF", "127.0.0.1", "1");
                // Assert
                Awaitility.await()
                    .atMost(Duration.ofSeconds(10))
                    .untilAsserted(() ->
                        assertThat(this.refresh(portOf(instance), current).statusCode()).isEqualTo(200)
                    );
            }
        }
    }

    /// Verifies that Spring Boot's own settings are enough to find Redis through Sentinels.
    /// Given: a Web instance that knows only the Sentinels and uses a Redis user with the documented permissions.
    /// Expect: a refresh grant rotates, and rotates again within thirty seconds after the primary is killed.
    @Test
    @DisplayName("continues on the promoted replica after Sentinel replaces a lost primary")
    void shouldRotateWhenSentinelReplacesThePrimary() throws Exception {
        // Arrange
        Grant grant = this.grant(this.createUser());
        try (var redis = RedisSentinel.start(); var instance = this.startInstance(redis.settings())) {
            String current = refreshToken(this.refresh(portOf(instance), grant.token()));
            // Act
            redis.losePrimary();
            // Assert
            Awaitility.await()
                .atMost(Duration.ofSeconds(30))
                .untilAsserted(() -> assertThat(this.refresh(portOf(instance), current).statusCode()).isEqualTo(200));
        }
    }

    /// Verifies the operational evidence of each result, without identities.
    /// Given: one rotation, one replay, one grant locked by another instance, and one lock that vanishes while held.
    /// Expect: one more measurement for each matching outcome of the refresh, lock wait and lock hold meters.
    @Test
    @DisplayName("measures refresh outcomes, lock waits and lost leases")
    void shouldRecordOutcomesWhenGrantsAreRefreshed() throws Exception {
        // Arrange
        Grant grant = this.grant(this.createUser());
        Grant busy = this.grant(this.createUser());
        Grant unlucky = this.grant(this.createUser());
        String lock = "taskmigo:web:lock:refresh-grant:" + busy.id();
        this.redis.opsForValue().set(lock, "another-instance", Duration.ofSeconds(30));
        List<Long> before = this.measurements();
        // Act
        this.refresh(this.port(), grant.token());
        this.refresh(this.port(), grant.token());
        this.refresh(this.port(), busy.token());
        this.redis.delete(lock);
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            UserLock user = this.lockUser(unlucky.user());
            var refresh = executor.submit(() -> this.refresh(this.port(), unlucky.token()));
            this.awaitBlockedWrites(1);
            this.dropLocks();
            user.release();
            assertThat(refresh.get(20, TimeUnit.SECONDS).statusCode()).isEqualTo(200);
        }
        // Assert
        List<Long> after = this.measurements();
        assertThat(IntStream.range(0, before.size()).mapToObj(index -> after.get(index) - before.get(index)))
            .as("rotated, rejected, unavailable, acquired, contended, released, lost")
            .containsExactly(2L, 1L, 1L, 2L, 1L, 1L, 1L);
    }

    private List<Long> measurements() {
        return List.of(
            this.count("taskmigo.oauth.refresh", "rotated"),
            this.count("taskmigo.oauth.refresh", "rejected"),
            this.count("taskmigo.oauth.refresh", "unavailable"),
            this.count("taskmigo.lock.acquire", "acquired"),
            this.count("taskmigo.lock.acquire", "contended"),
            this.count("taskmigo.lock.hold", "released"),
            this.count("taskmigo.lock.hold", "lost")
        );
    }

    private long count(String meter, String outcome) {
        return count(List.of(this.meters), meter, outcome);
    }

    private static long count(List<MeterRegistry> registries, String meter, String outcome) {
        return registries
            .stream()
            .flatMap(registry -> registry.find(meter).tag("outcome", outcome).timers().stream())
            .mapToLong(timer -> timer.count())
            .sum();
    }

    private static void assertInvalidGrant(HttpResponse<String> response) {
        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(response.body()).contains("\"error\":\"invalid_grant\"");
    }

    private static void assertTemporarilyUnavailable(HttpResponse<String> response) {
        assertThat(response.statusCode()).isEqualTo(503);
        assertThat(response.headers().firstValue("Retry-After")).hasValue("1");
        assertThat(response.body()).contains("\"error\":\"temporarily_unavailable\"");
    }

    /// Simulates the end of every lease, as after a Redis failover that lost ephemeral keys.
    private void dropLocks() {
        var names = Objects.requireNonNull(this.redis.keys("taskmigo:web:lock:refresh-grant:*"));
        assertThat(this.redis.delete(names)).isOne();
    }

    private void deleteUser(ManagedUser user) {
        AuditContexts.run(
            AuditContext.system("integration-fixture", AuditExecutor.test("web-test"), AuditCause.test("refresh-user")),
            () -> this.provisioning.deleteUser(user.username())
        );
    }

    private void registerClient(String id) {
        if (this.clients.findByClientId(id) == null) {
            this.clients.save(
                RegisteredClient.withId(id)
                    .clientId(id)
                    .clientSecret("{noop}" + id)
                    .clientAuthenticationMethod(ClientAuthenticationMethod.CLIENT_SECRET_BASIC)
                    .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                    .authorizationGrantType(AuthorizationGrantType.REFRESH_TOKEN)
                    .redirectUri("http://localhost/callback")
                    .scope("profile")
                    .tokenSettings(TokenSettings.builder().reuseRefreshTokens(false).build())
                    .build()
            );
        }
    }

    private ManagedUser createUser() {
        String username = "refresh-" + UUID.randomUUID();
        UUID id = AuditContexts.call(
            AuditContext.system("integration-fixture", AuditExecutor.test("web-test"), AuditCause.test("refresh-user")),
            () ->
                this.provisioning
                    .reconcileUser(username, "{noop}password", Set.of(), "Refresh", "User", Set.of(), Set.of())
                    .id()
        );
        return new ManagedUser(id, username);
    }

    private Grant grant(ManagedUser user) {
        String token = UUID.randomUUID().toString();
        String id = UUID.randomUUID().toString();
        var principal = new UserSessionPrincipal(
            user.id(),
            User.withUsername(user.username()).password("password").roles("USER").build()
        );
        Instant now = Instant.now();
        this.authorizations.save(
            OAuth2Authorization.withRegisteredClient(
                Objects.requireNonNull(this.clients.findByClientId("refresh-test"))
            )
                .id(id)
                .principalName(user.username())
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .authorizedScopes(Set.of("profile"))
                .attribute(
                    Principal.class.getName(),
                    UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities())
                )
                .accessToken(
                    new OAuth2AccessToken(
                        OAuth2AccessToken.TokenType.BEARER,
                        "access-" + token,
                        now,
                        now.plus(Duration.ofMinutes(5))
                    )
                )
                .refreshToken(new OAuth2RefreshToken(token, now, now.plus(Duration.ofHours(8))))
                .build()
        );
        return new Grant(id, user, token);
    }

    private ConfigurableApplicationContext startInstance() {
        return this.startInstance(Objects.requireNonNull(this.redisConnection.getStandalone()).getPort());
    }

    private ConfigurableApplicationContext startInstance(int redisPort) {
        return this.startInstance(
            "--spring.data.redis.host=" + Objects.requireNonNull(this.redisConnection.getStandalone()).getHost(),
            "--spring.data.redis.port=" + redisPort
        );
    }

    private ConfigurableApplicationContext startInstance(String... redis) {
        var arguments = Stream.of(
            "--server.port=0",
            "--spring.datasource.url=" + this.postgres.getJdbcUrl(),
            "--spring.datasource.username=" + this.postgres.getUsername(),
            "--spring.datasource.password=" + this.postgres.getPassword(),
            "--spring.flyway.enabled=false",
            "--taskmigo.oauth.signing-key-file=build/test-data/oauth-signing-key.pem",
            "--taskmigo.oauth.signing-key-auto-create=true"
        );
        return new SpringApplicationBuilder(TaskmigoApplication.class).run(
            Stream.of(arguments, RabbitTestConfiguration.arguments(), Stream.of(redis))
                .flatMap(Function.identity())
                .toArray(String[]::new)
        );
    }

    private static int portOf(ConfigurableApplicationContext context) {
        return Objects.requireNonNull(((ServletWebServerApplicationContext) context).getWebServer()).getPort();
    }

    private HttpResponse<String> refresh(int port, String token) throws Exception {
        return this.refresh(port, "refresh-test", token);
    }

    private HttpResponse<String> refresh(int port, String client, String token) throws Exception {
        String credentials = Base64.getEncoder().encodeToString(
            (client + ":" + client).getBytes(StandardCharsets.UTF_8)
        );
        return this.http.send(
            HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/oauth2/token"))
                .header("Authorization", "Basic " + credentials)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString("grant_type=refresh_token&refresh_token=" + token))
                .build(),
            HttpResponse.BodyHandlers.ofString()
        );
    }

    private static String refreshToken(HttpResponse<String> response) {
        var matcher = REFRESH_TOKEN.matcher(response.body());
        assertThat(matcher.find()).as("token response contains a refresh token").isTrue();
        return Objects.requireNonNull(matcher.group(1));
    }

    private String persistedToken(Grant grant) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select refresh_token_value from oauth2_authorization where id = ?",
                String.class,
                grant.id()
            )
        );
    }

    private UserLock lockUser(ManagedUser user) throws InterruptedException {
        return this.lockUser(user, () -> {});
    }

    /// Holds the User row in one transaction and runs the change in it just before the lock is released.
    private UserLock lockUser(ManagedUser user, Runnable change) throws InterruptedException {
        CountDownLatch held = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        Thread.ofVirtual().start(() ->
            this.lifecycle.runIfCredentialCurrent(user.id(), 0, () -> {
                held.countDown();
                awaitUninterruptibly(release);
                change.run();
            })
        );
        assertThat(held.await(10, TimeUnit.SECONDS)).isTrue();
        return release::countDown;
    }

    private static void awaitUninterruptibly(CountDownLatch latch) {
        try {
            assertThat(latch.await(20, TimeUnit.SECONDS)).isTrue();
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }

    private void awaitBlockedWrites(int expected) throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (System.nanoTime() < deadline) {
            Integer blocked = this.jdbc.queryForObject(
                "select count(*) from pg_stat_activity where wait_event_type = 'Lock' and query ilike '%users%'",
                Integer.class
            );
            if (Objects.requireNonNull(blocked) >= expected) {
                return;
            }
            Thread.sleep(20);
        }
        throw new AssertionError("Expected " + expected + " refresh writes to block on the persisted User lock");
    }

    private record ManagedUser(UUID id, String username) {}

    private record Grant(String id, ManagedUser user, String token) {}

    @FunctionalInterface
    private interface UserLock {
        void release();
    }
}
