package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import javax.sql.DataSource;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationContext;
import tools.jackson.databind.JsonNode;

/// Sets, changes and clears the managing Organization of accounts.
@Tag("feature/access")
@Tag("feature/audit")
@Tag("feature/organizations")
@Tag("feature/people")
class ManagingOrganizationApiIntegrationTest extends ManagingOrganizationTestSupport {

    private final DataSource dataSource;

    ManagingOrganizationApiIntegrationTest(ApplicationContext context) {
        super(context);
        this.dataSource = context.getBean(DataSource.class);
    }

    @Test
    @Tag("requirement:USER-BR-0009")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0001:V-Z7FRkN")
    @DisplayName("leaves every new account to the Instance")
    void shouldStartInstanceManaged() {
        UUID person = this.person();

        assertThat(this.managedBy(person)).isNull();
        assertThat(this.managedBy(this.operator)).isNull();
        assertThat(this.user(this.administrator, person).data().path("managingOrganization").isNull()).isTrue();
    }

    @Test
    @Tag("requirement:USER-BR-0009")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0002:8PInjxgM")
    @DisplayName("keeps the ID, sessions, records and access when the managing Organization moves")
    void shouldKeepEverythingElse() {
        UUID person = this.person();
        this.joined(this.organization, person, today(), null);
        UUID role = this.role(this.organization, unique("reader"));
        assertThat(this.grant(this.operator, this.organization, person, role).status()).isEqualTo(200);
        Place third = this.organization("third");
        String token = this.token(person);
        List<@Nullable String> access = this.stored();
        List<@Nullable String> records = this.storedRecords();
        String credential = this.credential(person);

        assertThat(this.set(this.administrator, person, this.otherOrganization.id(), null).status()).isEqualTo(200);
        assertThat(this.set(this.administrator, person, third.id(), this.otherOrganization.id()).status()).isEqualTo(
            200
        );
        assertThat(this.set(this.administrator, person, null, third.id()).status()).isEqualTo(200);

        assertThat(this.stored()).isEqualTo(access);
        assertThat(this.storedRecords()).isEqualTo(records);
        assertThat(this.credential(person)).isEqualTo(credential);
        assertThat(this.send(token, "GET", this.organization.at("organization-people"), null).status()).isIn(200, 403);
        assertThat(this.send(token, "GET", "/api/v0/groups", null).status()).isEqualTo(200);
    }

    private String credential(UUID person) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select concat(password_hash, ':', credential_revision) from users where id = ?",
                String.class,
                person
            )
        );
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0003:OnvPD3HI")
    @DisplayName("moves an account away from an archived Organization or clears it")
    void shouldLeaveArchivedOrganization() {
        UUID moved = this.person();
        UUID cleared = this.person();
        this.manage(moved, this.organization);
        this.manage(cleared, this.organization);
        this.archive(this.organization);

        assertThat(
            this.set(this.administrator, moved, this.otherOrganization.id(), this.organization.id()).status()
        ).isEqualTo(200);
        assertThat(this.set(this.administrator, cleared, null, this.organization.id()).status()).isEqualTo(200);

        assertThat(this.managedBy(moved)).isEqualTo(this.otherOrganization.id());
        assertThat(this.managedBy(cleared)).isNull();
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0004:Ax9Q9pN3")
    @DisplayName("refuses a change that was read before somebody else changed it")
    void shouldRefuseStaleChange() {
        UUID person = this.person();
        this.manage(person, this.organization);
        this.manage2(person, this.otherOrganization, this.organization);
        Place third = this.organization("third");

        Answer answer = this.set(this.administrator, person, third.id(), this.organization.id());

        assertThat(answer.status()).isEqualTo(409);
        assertThat(this.managedBy(person)).isEqualTo(this.otherOrganization.id());
    }

    private void manage2(UUID person, Place to, Place from) {
        assertThat(this.set(this.operator, person, to.id(), from.id()).status()).isEqualTo(200);
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0005:IUv1OBQp")
    @DisplayName("changes and records nothing when the stored Organization is chosen again")
    void shouldIgnoreSameOrganization() {
        UUID person = this.person();
        this.manage(person, this.organization);

        Answer again = this.set(this.administrator, person, this.organization.id(), this.organization.id());

        assertThat(again.status()).isEqualTo(200);
        assertThat(this.managementHistory(person)).hasSize(1);
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0006:3vZaEF5K")
    @DisplayName("applies one of two changes that are made at once from the same value")
    void shouldApplyOneOfConcurrentChanges() {
        UUID person = this.person();

        List<Answer> answers = atOnce(
            List.of(
                () -> this.set(this.operator, person, this.organization.id(), null),
                () -> this.set(this.administrator, person, this.otherOrganization.id(), null)
            )
        );

        assertThat(answers).extracting(Answer::status).containsExactlyInAnyOrder(200, 409);
        assertThat(this.managementHistory(person)).hasSize(1);
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0007:iiND513w")
    @DisplayName("refuses an archived or unknown Organization")
    void shouldRefuseUnusableOrganization() {
        UUID person = this.person();
        this.archive(this.otherOrganization);

        assertThat(this.set(this.administrator, person, this.otherOrganization.id(), null).status()).isEqualTo(422);
        assertThat(this.set(this.administrator, person, UUID.randomUUID(), null).status()).isEqualTo(422);
        assertThat(this.managedBy(person)).isNull();
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0008:GqjC7NT-")
    @DisplayName("sets an Organization before it is archived or not at all")
    void shouldSerializeWithArchiving() {
        for (int round = 0; round < 5; round++) {
            Place target = this.organization("race-" + round);
            UUID person = this.person();

            List<Answer> answers = atOnce(
                List.of(
                    () -> this.set(this.administrator, person, target.id(), null),
                    () -> this.call(this.operator, "POST", "/api/v0/organizations/" + target.id() + "/archive", null)
                )
            );

            assertThat(answers.get(1).status()).isEqualTo(200);
            assertThat(answers.get(0).status()).isIn(200, 422);
            assertThat(this.managedBy(person)).isEqualTo(answers.get(0).status() == 200 ? target.id() : null);
            if (answers.get(0).status() == 200) {
                assertThat(this.recordedAt("user", person)).isBeforeOrEqualTo(
                    this.recordedAt("organization", target.id())
                );
            }
        }
    }

    /// Returns when the last change of an entity was written to the history.
    private Instant recordedAt(String type, UUID id) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select max(occurred_at) from audit_logs where entity_type = ? and entity_id = ?",
                Timestamp.class,
                type,
                id.toString()
            )
        ).toInstant();
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0009:nObOMtJE")
    @DisplayName("refuses the own account, the System User and deleted accounts")
    void shouldRefuseProtectedAccounts() {
        UUID system = Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );
        UUID retained = this.person();
        this.makeUnavailable(retained, "RETAINED");
        UUID tombstone = this.person();
        this.makeUnavailable(tombstone, "TOMBSTONE");

        for (UUID target : List.of(this.administrator, system, retained, tombstone)) {
            for (Object organization : new Object[] { this.organization.id(), null }) {
                Answer answer = this.set(this.administrator, target, organization, null);
                assertThat(answer.status())
                    .as(target + " " + answer.json())
                    .isIn(403, 404, 422);
            }
            assertThat(this.managedBy(target)).isNull();
            assertThat(this.managementHistory(target)).isEmpty();
        }
    }

    @ParameterizedTest
    @ValueSource(strings = { "role", "group", "child group" })
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0010:4p7al9Op")
    @DisplayName("refuses an account with Instance access beyond the Global baseline")
    void shouldRefuseAccountWithInstanceAccess(String access) {
        UUID person = this.person();
        this.manage(person, this.organization);
        UUID role = this.role(this.instance, unique("extra"));
        if (access.equals("role")) {
            this.giveInstanceRoles(person, role);
        } else {
            UUID group = this.group(
                this.instance,
                unique("team"),
                access.equals("group") ? new UUID[] { role } : new UUID[0]
            );
            if (access.equals("child group")) {
                UUID child = this.group(this.instance, unique("child"), role);
                assertThat(
                    this.call(
                        this.operator,
                        "PATCH",
                        "/api/v0/groups/" + group,
                        Map.of("groupIds", List.of(child))
                    ).status()
                ).isEqualTo(200);
            }
            Answer joined = this.join(person, group);
            assertThat(joined.status()).as(joined.json().toString()).isEqualTo(200);
        }

        for (Object organization : new Object[] { this.otherOrganization.id(), this.organization.id(), null }) {
            Answer answer = this.set(this.administrator, person, organization, this.organization.id());
            assertThat(answer.status()).as(answer.json().toString()).isEqualTo(422);
        }
        assertThat(this.managedBy(person)).isEqualTo(this.organization.id());
        assertThat(this.managementHistory(person)).hasSize(1);
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0011:JKH-4cXE")
    @DisplayName("accepts access that stays within the Global baseline of the Instance")
    void shouldAcceptOtherAccess() {
        UUID person = this.person();
        UUID organizationRole = this.role(this.organization, unique("reader"));
        assertThat(this.grant(this.operator, this.organization, person, organizationRole).status()).isEqualTo(200);
        UUID projectRole = this.role(this.project, unique("reader"));
        assertThat(this.grant(this.operator, this.project, person, projectRole).status()).isEqualTo(200);
        UUID team = this.group(this.instance, unique("team"));
        assertThat(this.join(person, team).status()).isEqualTo(200);

        assertThat(this.set(this.administrator, person, this.organization.id(), null).status()).isEqualTo(200);
    }

    @ParameterizedTest
    @ValueSource(strings = { "DISABLED", "SUSPENDED" })
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0012:AO0avdQw")
    @DisplayName("sets, moves and clears the managing Organization of an inactive account")
    void shouldChangeInactiveAccount(String status) {
        UUID person = this.person();
        this.makeUnavailable(person, status);

        this.manage(person, this.organization);
        this.manage2(person, this.otherOrganization, this.organization);
        assertThat(this.set(this.operator, person, null, this.otherOrganization.id()).status()).isEqualTo(200);

        assertThat(this.managedBy(person)).isNull();
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0013:W9Albxuk")
    @DisplayName("checks the Instance access again once a grant that holds the lock is stored")
    void shouldCheckAccessUnderTheLock() throws Exception {
        UUID person = this.person();
        UUID role = this.role(this.instance, unique("extra"));
        CompletableFuture<Answer> change;
        try (Connection granting = this.dataSource.getConnection()) {
            granting.setAutoCommit(false);
            this.lockInstanceAccess(granting);
            change = CompletableFuture.supplyAsync(() ->
                this.set(this.administrator, person, this.organization.id(), null)
            );
            this.awaitBlocked();
            try (
                PreparedStatement insert = granting.prepareStatement(
                    "insert into subject_role_bindings (id, subject_type, subject_id, role_id) values (?, 'identity:user', ?, ?)"
                )
            ) {
                insert.setObject(1, UUID.randomUUID());
                insert.setObject(2, person);
                insert.setObject(3, role);
                insert.executeUpdate();
            }
            granting.commit();
        }

        assertThat(change.get(30, TimeUnit.SECONDS).status()).isEqualTo(422);
        assertThat(this.managedBy(person)).isNull();
    }

    private void lockInstanceAccess(Connection connection) throws SQLException {
        try (
            PreparedStatement lock = connection.prepareStatement("select id from access_scopes where id = ? for update")
        ) {
            lock.setObject(1, this.instance.id());
            lock.executeQuery();
        }
    }

    /// Waits until another transaction waits for a row lock.
    private void awaitBlocked() throws InterruptedException {
        for (int attempt = 0; attempt < 200; attempt++) {
            Integer waiting = this.jdbc.queryForObject(
                "select count(*) from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'",
                Integer.class
            );
            if (waiting != null && waiting > 0) {
                return;
            }
            Thread.sleep(50);
        }
    }

    @Test
    @Tag("requirement:USER-BR-0009")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0014:D9jI-N-J")
    @DisplayName("keeps the relationship when Instance access is given later")
    void shouldKeepRelationshipAfterGrant() {
        UUID person = this.person();
        this.manage(person, this.organization);

        this.giveInstanceRoles(person, this.role(this.instance, unique("extra")));

        assertThat(this.managedBy(person)).isEqualTo(this.organization.id());
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0015:uJv8SsXw")
    @DisplayName("lets the installed Administrator and System Operator set it")
    void shouldLetInstalledRolesSet() {
        UUID first = this.person();
        UUID second = this.person();

        assertThat(this.set(this.administrator, first, this.organization.id(), null).status()).isEqualTo(200);
        assertThat(this.set(this.operator, second, this.organization.id(), null).status()).isEqualTo(200);
    }

    @ParameterizedTest
    @ValueSource(strings = { "basic", "target administrator", "current administrator", "custom role", "user editor" })
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0016:MOAGOwxN")
    @DisplayName("refuses every grant other than those of the Instance that reach the operation")
    void shouldRefuseOtherGrants(String grant) {
        UUID person = this.person();
        this.manage(person, this.organization);
        UUID caller = this.callerWith(grant);

        for (String query : List.of("", this.organization.query(), this.otherOrganization.query())) {
            Answer answer = this.call(
                caller,
                "PUT",
                managingOrganization(person) + query,
                change(this.otherOrganization.id(), this.organization.id())
            );
            assertThat(answer.status())
                .as(query + answer.json())
                .isIn(403, 404);
        }
        assertThat(this.managedBy(person)).isEqualTo(this.organization.id());
        assertThat(this.managementHistory(person)).hasSize(1);
    }

    /// Puts a person into an Instance Group beside the Groups that the account already has.
    private Answer join(UUID person, UUID group) {
        List<String> groups = new ArrayList<>(
            this.get(this.operator, "/api/v0/users/" + person)
                .data()
                .path("groups")
                .path("assigned")
                .valueStream()
                .map(assigned -> assigned.path("id").asString())
                .toList()
        );
        groups.add(group.toString());
        return this.call(this.operator, "PATCH", "/api/v0/users/" + person, Map.of("groupIds", groups));
    }

    private UUID callerWith(String grant) {
        return switch (grant) {
            case "target administrator" -> this.otherOrganization.administrator();
            case "current administrator" -> this.organization.administrator();
            case "custom role" -> {
                UUID caller = this.person();
                this.permit(
                    this.organization,
                    caller,
                    allow("managing", "PUT", "/api/v0/users/[^/]+/managing-organization")
                );
                yield caller;
            }
            case "user editor" -> {
                UUID caller = this.person();
                this.giveInstanceRoles(caller, this.instanceRole(allow("editor", "PATCH", "/api/v0/users/.*")));
                yield caller;
            }
            default -> this.person();
        };
    }

    private UUID instanceRole(List<Map<String, Object>> statements) {
        UUID[] ids = statements
            .stream()
            .map(statement -> this.create(this.operator, this.instance, "statements", statement))
            .toArray(UUID[]::new);
        UUID role = this.create(this.operator, this.instance, "roles", Map.of("code", unique("r"), "displayName", "r"));
        assertThat(this.setStatements(this.operator, this.instance, role, ids).status()).isEqualTo(200);
        return role;
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0017:9jzBEF5e")
    @DisplayName("obeys a Deny of the request or of the account")
    void shouldObeyDeny() {
        String path = "/api/v0/users/[^/]+/managing-organization";
        UUID person = this.person();
        UUID denied = this.instanceRole(List.of(request(unique("deny"), "deny", "PUT", path)));
        UUID hidden = this.instanceRole(
            List.of(object(unique("hide"), "deny", "PUT", path, "object.id == \"" + person + "\""))
        );

        for (UUID role : List.of(denied, hidden)) {
            for (String installedRole : List.of("administrator", "system-operator")) {
                UUID caller = this.person(this.installed.role(installedRole));
                this.giveInstanceRoles(caller, this.installed.role(installedRole), role);

                Answer answer = this.set(caller, person, this.organization.id(), null);

                assertThat(answer.status())
                    .as(installedRole + answer.json())
                    .isIn(403, 404);
            }
        }
        assertThat(this.managedBy(person)).isNull();
    }

    @Test
    @Tag("requirement:USER-BR-0009")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0018:1Iocjb5Y")
    @DisplayName("keeps the managing Organization of a disabled or retained account")
    void shouldKeepWhileDisabledOrRetained() {
        for (String status : List.of("DISABLED", "RETAINED")) {
            UUID person = this.person();
            this.manage(person, this.organization);

            this.makeUnavailable(person, status);

            assertThat(this.managedBy(person)).isEqualTo(this.organization.id());
        }
    }

    @Test
    @Tag("requirement:USER-BR-0009")
    @Tag("requirement:USER-RETENTION-FR-0010")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0019:xp87jsLi")
    @DisplayName("clears the managing Organization of a tombstoned account")
    void shouldClearOnTombstone() {
        UUID person = this.person();
        this.manage(person, this.organization);

        this.makeUnavailable(person, "TOMBSTONE");

        assertThat(this.managedBy(person)).isNull();
    }

    @Test
    @Tag("requirement:USER-BR-0009")
    @Tag("requirement:USER-RETENTION-FR-0010")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0020:4KDXDOGk")
    @DisplayName("never leaves a tombstoned account with a managing Organization")
    void shouldSerializeWithDeletion() {
        this.retainFor(0);
        try {
            for (int round = 0; round < 5; round++) {
                UUID person = this.person();

                List<Answer> answers = atOnce(
                    List.of(
                        () -> this.set(this.administrator, person, this.organization.id(), null),
                        () -> this.call(this.operator, "DELETE", "/api/v0/users/" + person, null)
                    )
                );

                assertThat(answers.get(1).status()).isEqualTo(200);
                assertThat(answers.get(0).status()).isIn(200, 404, 422);
                assertThat(this.managedBy(person)).isNull();
            }
        } finally {
            this.resetRetention();
        }
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0021:en10o5Bo")
    @DisplayName("records each set, change and clear once with the old and new Organization")
    void shouldAuditEachChange() {
        UUID person = this.person();

        this.manage(person, this.organization);
        this.manage2(person, this.otherOrganization, this.organization);
        assertThat(this.set(this.operator, person, null, this.otherOrganization.id()).status()).isEqualTo(200);
        assertThat(this.set(this.operator, person, this.organization.id(), this.organization.id()).status()).isEqualTo(
            409
        );

        List<String> history = this.managementHistory(person);
        assertThat(history)
            .hasSize(3)
            .allSatisfy(event -> assertThat(event).startsWith(this.operator + " UPDATE"));
        assertThat(history.get(0)).contains(this.organization.id().toString());
        assertThat(history.get(1))
            .contains(this.organization.id().toString())
            .contains(this.otherOrganization.id().toString());
        assertThat(history.get(2)).contains(this.otherOrganization.id().toString());
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0045:NdrQNn00")
    @DisplayName("names the managing Organization in the details of a person and tells whether it is archived")
    void shouldNameManagingOrganization() {
        UUID person = this.person();
        this.manage(person, this.organization);

        JsonNode active = this.user(this.operator, person).data().path("managingOrganization");
        this.archive(this.organization);
        JsonNode archived = this.user(this.operator, person).data().path("managingOrganization");

        assertThat(active.path("id").asString()).isEqualTo(this.organization.id().toString());
        assertThat(active.path("name").asString()).isNotBlank();
        assertThat(active.path("archived").asBoolean()).isFalse();
        assertThat(archived.path("archived").asBoolean()).isTrue();
    }

    @Test
    @Tag("requirement:USER-FR-0014")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0022:sAMwW6f5")
    @DisplayName("keeps the managing Organization when the history cannot be written")
    void shouldFailWithoutHistory() throws Exception {
        UUID person = this.person();

        try (AutoCloseable _ = this.failingHistory()) {
            assertThat(this.set(this.operator, person, this.organization.id(), null).status()).isEqualTo(500);
        }

        assertThat(this.managedBy(person)).isNull();
    }

    @Test
    @Tag("requirement:USER-UI-0001")
    @Tag("testcase:MANAGING-ORGANIZATION-TC-0040:-B9urWwN")
    @DisplayName("filters Users by their managing Organization")
    void shouldFilterUsers() {
        List<UUID> managed = Stream.generate(this::person).limit(3).toList();
        managed.forEach(person -> this.manage(person, this.organization));
        UUID other = this.person();
        this.manage(other, this.otherOrganization);
        this.person();

        Answer answer = this.get(
            this.administrator,
            "/api/v0/users?pageSize=2&filterBy=" +
                encode("object.managingOrganizationId == \"" + this.organization.id() + "\"")
        );
        Answer combined = this.get(
            this.administrator,
            "/api/v0/users?filterBy=" +
                encode(
                    "object.managingOrganizationId == \"" +
                        this.organization.id() +
                        "\" && object.username == \"" +
                        this.username(managed.get(1)) +
                        "\""
                )
        );

        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        assertThat(total(answer)).isEqualTo(3);
        assertThat(total(combined)).isOne();
        assertThat(combined.data().get(0).path("id").asString()).isEqualTo(managed.get(1).toString());
    }

    private static String encode(String value) {
        return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8);
    }
}
