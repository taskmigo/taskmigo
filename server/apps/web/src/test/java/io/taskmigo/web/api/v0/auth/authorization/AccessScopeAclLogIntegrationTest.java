package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.zaxxer.hikari.HikariDataSource;
import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;

/// Explains decisions of an Organization, and decisions about given access, in the ACL log.
@Tag("requirement:AUTHORIZATION-FR-0012")
@TestPropertySource(properties = "taskmigo.acl-log.recording=true")
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/organizations")
class AccessScopeAclLogIntegrationTest extends AccessScopeTestSupport {

    private static final Duration PATIENCE = Duration.ofSeconds(15);

    private final HikariDataSource connections;

    AccessScopeAclLogIntegrationTest(ApplicationContext context, HikariDataSource connections) {
        super(context);
        this.connections = connections;
    }

    /// Entries are written in order, so once the last request is stored the background writer is idle.
    @AfterEach
    void waitForWriter() {
        this.entry(this.get(this.operator, "/api/v0/groups"));
        await()
            .atMost(PATIENCE)
            .until(() -> this.connections.getHikariPoolMXBean().getActiveConnections() == 0);
    }

    /// Given: a Statement of the Instance that applies in every Organization, and one of the Organization with the same
    /// code.
    /// Expect: the entry names the Organization, and both Statements with their owners.
    @Tag("testcase:ACCESS-TC-0150:BgmFbb5V")
    @Test
    @DisplayName("tells the statements of two owners apart")
    void shouldKeepBothStatementsWhenCodesAreEqual() {
        // Arrange
        UUID ofInstance = this.create(
            this.operator,
            this.instance,
            "statements",
            applying(request("read_roles", "allow", "GET", "/api/v0/roles"), "every_organization")
        );
        UUID carrier = this.create(
            this.operator,
            this.instance,
            "roles",
            Map.of("code", "carrier", "displayName", "Carrier")
        );
        this.setStatements(this.operator, this.instance, carrier, ofInstance);
        UUID ofOrganization = this.create(
            this.operator,
            this.organization,
            "statements",
            request("read_roles", "allow", "GET", "/api/v0/roles")
        );
        UUID person = this.person(carrier);
        this.grant(
            this.organization.administrator(),
            this.organization,
            person,
            this.role(this.organization, "reader", ofOrganization)
        );

        // Act
        String request = this.entry(this.get(person, this.organization.at("roles")));

        // Assert
        JsonNode entry = this.log(request);
        assertThat(entry.path("accessScope").path("type").asString()).isEqualTo("ORGANIZATION");
        assertThat(entry.path("accessScope").path("id").asString()).isEqualTo(this.organization.id().toString());
        List<JsonNode> statements = this.statements(request, true);
        assertThat(statements)
            .extracting(row -> row.path("statement").path("code").asString())
            .containsOnly("read_roles");
        assertThat(statements)
            .extracting(row -> row.path("accessScope").path("type").asString())
            .containsExactlyInAnyOrder("INSTANCE", "ORGANIZATION");
        assertThat(statements).allSatisfy(row -> assertThat(row.path("decides").asBoolean()).isTrue());
    }

    /// Given: an Organization Administrator who gives an ordinary Role, gives a kept one, and only renames one.
    /// Expect: the first two are decided by delegation, as allowed and as refused; the refused one has no audit event.
    /// The last one says that the request gave no access.
    @Tag("testcase:ACCESS-TC-0111:aPPIU_r5")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0036")
    @DisplayName("explains the decision about given access")
    void shouldExplainDelegationWhenRequestGivesAccess() {
        // Arrange
        UUID administrator = this.organization.administrator();
        UUID ordinary = this.role(this.organization, "ordinary-role");
        UUID kept = this.role(this.organization, "kept-role");
        UUID log = this.create(
            this.operator,
            this.organization,
            "statements",
            request("read_the_log", "allow", "GET", "/api/v0/acl-logs")
        );
        this.setStatements(this.operator, this.organization, kept, log);
        UUID person = this.person();

        // Act
        String allowed = this.entry(this.grant(administrator, this.organization, person, ordinary));
        int audited = this.audited(person);
        Answer answer = this.grant(administrator, this.organization, person, kept);
        String refused = this.entry(answer);
        String renamed = this.entry(
            this.call(
                administrator,
                "PATCH",
                this.organization.at("roles/" + ordinary),
                Map.of("displayName", "Renamed")
            )
        );

        // Assert
        assertThat(answer.status()).isEqualTo(403);
        assertThat(this.audited(person)).isEqualTo(audited);
        assertThat(this.log(allowed).path("allowed").asBoolean()).isTrue();
        assertThat(this.log(allowed).path("decidedIn").asString()).isEqualTo("DELEGATION");
        assertThat(this.log(refused).path("allowed").asBoolean()).isFalse();
        assertThat(this.log(refused).path("decidedIn").asString()).isEqualTo("DELEGATION");
        assertThat(this.log(renamed).path("decidedIn").asString()).isEqualTo("OBJECT");
        assertThat(this.delegation(allowed, true)).containsExactly("ALLOWS");
        assertThat(this.delegation(refused, true)).containsExactly("DOES_NOT_MATCH");
        assertThat(this.delegation(renamed, false)).containsExactly("NO_ACCESS_GIVEN");
    }

    private int audited(UUID person) {
        Integer count = this.jdbc.queryForObject(
            "select count(*) from audit_logs where entity_id = ?",
            Integer.class,
            person.toString()
        );
        return count == null ? 0 : count;
    }

    private List<String> delegation(String request, boolean tookPart) {
        return this.statements(request, tookPart)
            .stream()
            .filter(row -> row.path("statement").path("scope").asString().equals("DELEGATION"))
            .map(row -> row.path("result").asString())
            .toList();
    }

    private JsonNode log(String request) {
        Answer answer = this.get(this.operator, "/api/v0/acl-logs/" + request);
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        return answer.data().path("entry");
    }

    private List<JsonNode> statements(String request, boolean tookPart) {
        return this.get(this.operator, "/api/v0/acl-logs/" + request + "/statements?pageSize=100&tookPart=" + tookPart)
            .data()
            .valueStream()
            .toList();
    }

    /// Waits until the entry of an answered request is stored, and returns its identity.
    private String entry(Answer answer) {
        String request = answer.requestId();
        await()
            .atMost(PATIENCE)
            .until(
                () ->
                    this.jdbc
                        .queryForList(
                            "select request_id from acl_log_entries where request_id = ?",
                            UUID.class,
                            UUID.fromString(request)
                        )
                        .size() == 1
            );
        return request;
    }
}
