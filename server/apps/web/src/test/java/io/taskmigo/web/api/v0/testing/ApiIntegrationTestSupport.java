package io.taskmigo.web.api.v0.testing;

import io.taskmigo.RabbitTestConfiguration;
import io.taskmigo.RedisTestConfiguration;
import io.taskmigo.WebDatabaseTestConfiguration;
import io.taskmigo.testing.postgres.ResettablePostgresTest;
import java.net.URI;
import org.jspecify.annotations.NullMarked;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestConstructor;

/// Supplies a running, authenticated Taskmigo API server to HTTP integration tests.
///
/// The client is cached for each JUnit test instance, so a scenario receives one real OAuth access token while
/// exercising the production HTTP security filter chain.
@NullMarked
@ResettablePostgresTest
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
        "taskmigo.oauth.signing-key-file=build/test-data/oauth-signing-key.pem",
        "taskmigo.oauth.signing-key-auto-create=true",
    }
)
@Import({ WebDatabaseTestConfiguration.class, RedisTestConfiguration.class, RabbitTestConfiguration.class })
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
public abstract class ApiIntegrationTestSupport {

    @LocalServerPort
    private int port;

    private @Nullable TaskmigoApiClient api;

    /// Returns the random HTTP port of the current integration-test server.
    protected final int port() {
        return this.port;
    }

    /// Returns the authenticated client for the current integration-test server.
    protected final TaskmigoApiClient api() {
        TaskmigoApiClient existing = this.api;
        if (existing != null) {
            return existing;
        }

        TaskmigoApiClient created = new TaskmigoApiClient(
            URI.create("http://localhost:" + this.port),
            new TaskmigoApiClient.ClientCredentials("browser", "integration-secret")
        );
        this.api = created;
        return created;
    }
}
