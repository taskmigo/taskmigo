package io.taskmigo.migration;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.migration.install.ticket.TicketSeedDefinition;
import io.taskmigo.migration.install.ticket.TicketSeedLoader;
import io.taskmigo.migration.reconciliation.identityaccess.IdentityAccessDefinition;
import io.taskmigo.migration.reconciliation.identityaccess.IdentityAccessDefinitionLoader;
import io.taskmigo.migration.reconciliation.oauth.OAuthClientDefinition;
import io.taskmigo.migration.reconciliation.oauth.OAuthClientDefinitionLoader;
import io.taskmigo.migration.resource.MigrationYamlReader;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

@Tag("feature/installation")
class MigrationDefinitionLoaderUnitTest {

    /**
     * Verifies that migration resources preserve raw credentials for application-side hashing.
     *
     * Given: explicit raw system-user and browser-client credentials plus a browser host.
     * Expect: YAML placeholders resolve to the raw values without adding an encoder prefix.
     */
    @Test
    @DisplayName("loads raw migration credentials from the environment")
    void shouldLoadRawCredentialsWhenEnvironmentPropertiesArePresent() {
        // Arrange
        var environment = new MockEnvironment()
            .withProperty("TM_SYSTEM_PASSWORD", "raw:#\"system-password")
            .withProperty("TM_BROWSER_CLIENT_SECRET", "raw:#\"browser-secret")
            .withProperty("TM_BROWSER_HOST_NAME", "http://localhost");
        var yaml = new MigrationYamlReader();
        var identity = new IdentityAccessDefinitionLoader(yaml, environment);
        var oauth = new OAuthClientDefinitionLoader(yaml, environment);

        // Act
        var resources = identity.load();
        OAuthClientDefinition browser = Objects.requireNonNull(oauth.load().get("browser"));

        // Assert
        assertThat(resources.users())
            .filteredOn(user -> user.username().equals("system"))
            .extracting(IdentityAccessDefinition.User::password)
            .containsExactly("raw:#\"system-password");
        assertThat(browser.rawSecret()).isEqualTo("raw:#\"browser-secret");
        assertThat(browser.redirectUris()).containsExactly("http://localhost/api/auth/callback");
        assertThat(browser.postLogoutRedirectUris()).containsExactly("http://localhost/");
    }

    /**
     * Verifies that disabling browser authentication removes browser-client provisioning requirements.
     *
     * Given: browser authentication is disabled and no browser client secret or host is configured.
     * Expect: the resource loader returns no managed OAuth clients while still loading identity resources.
     */
    @Test
    @DisplayName("skips browser client resources when browser authentication is disabled")
    void shouldSkipBrowserClientWhenBrowserAuthenticationIsDisabled() {
        // Arrange
        var environment = new MockEnvironment()
            .withProperty("TM_SYSTEM_PASSWORD", "raw-system-password")
            .withProperty("TM_BROWSER_AUTHENTICATION_ENABLED", "false");
        var yaml = new MigrationYamlReader();
        var identity = new IdentityAccessDefinitionLoader(yaml, environment);
        var oauth = new OAuthClientDefinitionLoader(yaml, environment);

        // Act
        var resources = identity.load();

        // Assert
        assertThat(resources.users()).allSatisfy(user -> assertThat(user.absent()).isFalse());
        assertThat(resources.roles()).allSatisfy(role -> assertThat(role.absent()).isFalse());
        assertThat(resources.groups()).allSatisfy(group -> assertThat(group.absent()).isFalse());
        assertThat(resources.statements()).allSatisfy(statement -> assertThat(statement.absent()).isFalse());
        assertThat(oauth.load()).isEmpty();
        assertThat(resources.users()).extracting(IdentityAccessDefinition.User::username).contains("system");
    }

    /**
     * Verifies that the default Ticket resources express their relationships using stable keys.
     *
     * Given: the bundled field, Type and Ticket YAML files.
     * Expect: Task references description, and the example uses Task with a populated description.
     */
    @Test
    @DisplayName("loads declarative Ticket fields, Types and example values")
    void shouldLoadTicketSeedWhenResourcesArePresent() {
        // Arrange
        var loader = new TicketSeedLoader(new MigrationYamlReader(), true);

        // Act
        var resources = loader.load();

        // Assert
        assertThat(resources.ticketFields()).containsExactly(
            new TicketSeedDefinition.TicketField(
                "description",
                Map.of("en", "Description", "vi", "Mô tả", "ja", "説明"),
                TicketFieldType.STRING
            )
        );
        assertThat(resources.ticketTypes()).containsExactly(
            new TicketSeedDefinition.TicketType(
                "task",
                "Task",
                List.of(new TicketSeedDefinition.TicketFieldReference("description", null, false, Map.of()))
            )
        );
        assertThat(resources.tickets())
            .singleElement()
            .satisfies(ticket -> {
                assertThat(ticket.type()).isEqualTo("task");
                assertThat(ticket.title()).isEqualTo("Hello World! 👋");
                assertThat(ticket.status()).isEqualTo("OPEN");
                assertThat(ticket.customFields()).containsOnlyKeys("description");
                assertThat(Objects.toString(ticket.customFields().get("description"))).contains("Welcome to Taskmigo!");
            });
    }

    /**
     * Verifies that optional input constraints are normalized without making the stored map nullable.
     *
     * Given: a field reference constructed without constraints.
     * Expect: its constraints accessor returns an empty map.
     */
    @Test
    @DisplayName("defaults omitted field constraints to an empty map")
    void shouldDefaultConstraintsWhenInputIsNull() {
        // Arrange
        var reference = new TicketSeedDefinition.TicketFieldReference("description", null, false, null);

        // Act
        var constraints = reference.constraints();

        // Assert
        assertThat(constraints).isEmpty();
    }
}
