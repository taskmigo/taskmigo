package io.taskmigo.web.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import javax.sql.DataSource;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationContext;
import org.springframework.security.crypto.password.PasswordEncoder;

/// Proves through the real API, with the installed Statements, that only a System Operator sets passwords.
@Tag("feature/access")
@Tag("feature/people")
class SystemOperatorPasswordIntegrationTest extends AccessScopeTestSupport {

    private static final String FIRST = "first-passphrase-111";
    private static final String SECOND = "second-passphrase-222";
    private static final String GLOBAL = "global";

    private final UserService users;
    private final PasswordEncoder encoder;
    private final DataSource connections;

    SystemOperatorPasswordIntegrationTest(
        ApplicationContext context,
        UserService users,
        PasswordEncoder encoder,
        DataSource connections
    ) {
        super(context);
        this.users = users;
        this.encoder = encoder;
        this.connections = connections;
    }

    /// Given: targets with no password, a permanent one and a temporary one.
    /// Expect: an Administrator is refused the check and every change, and nothing of the targets changes.
    @Tag("requirement:USER-FR-0009")
    @Tag("testcase:PEOPLE-TC-0232:fZG1Mntl")
    @Tag("requirement:USER-AC-0012")
    @Test
    @DisplayName("[#737] refuses an Administrator the check and every change")
    void shouldRefuseWhenActorIsAdministrator() {
        List<UUID> targets = List.of(
            this.person(this.installed.role("system-operator")),
            this.person(this.installed.role("administrator")),
            this.person()
        );
        this.set(this.operator, targets.get(0), FIRST, false);
        this.set(this.operator, targets.get(1), FIRST, true);

        for (UUID target : targets) {
            AuthenticationInfo before = this.credential(target);
            String session = before.passwordChangeRequired() ? null : this.token(target);
            int history = this.history(target);

            assertThat(this.check(this.administrator, target)).isEqualTo(403);
            assertThat(this.set(this.administrator, target, SECOND, true)).isEqualTo(403);
            assertThat(this.set(this.administrator, target, SECOND, false)).isEqualTo(403);

            assertThat(this.credential(target)).isEqualTo(before);
            assertThat(this.history(target)).isEqualTo(history);
            if (session != null) {
                assertThat(this.send(session, "GET", "/api/v0/me/settings", null).status()).isEqualTo(200);
            }
        }
    }

    /// Given: a manager whose own Role allows the check, the change and the target records.
    /// Expect: the Deny of Basic User still wins for every kind of target.
    @Tag("testcase:PEOPLE-TC-0233:bKcZP5Wz")
    @Tag("requirement:USER-FR-0009")
    @Test
    @DisplayName("[#737] is not opened by a custom Role with password Allows")
    void shouldRefuseWhenCustomRoleAllowsPasswords() {
        UUID manager = this.person(this.passwordManager());

        for (UUID target : List.of(this.operator, this.administrator, this.person())) {
            AuthenticationInfo before = this.credential(target);

            assertThat(this.check(manager, target)).isEqualTo(403);
            assertThat(this.set(manager, target, FIRST, true)).isEqualTo(403);
            assertThat(this.credential(target)).isEqualTo(before);
        }
    }

    /// Given: an actor who has the System Operator Role directly, through a Group, a child Group or a parent Role.
    /// Expect: temporary and then permanent passwords are stored for every kind of target.
    @Tag("testcase:PEOPLE-TC-0234:DaQ-m854")
    @Tag("requirement:USER-FR-0009")
    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = { "directly", "group", "child-group", "parent-role" })
    @DisplayName("[#737] lets a System Operator set passwords however the Role was given")
    void shouldSetPasswordWhenActorIsEffectiveSystemOperator(String source) {
        UUID actor = this.systemOperator(source).person();

        for (UUID target : List.of(this.operator, this.administrator, this.person())) {
            assertThat(this.check(actor, target)).isEqualTo(200);
            assertThat(this.set(actor, target, FIRST, true)).isEqualTo(200);
            assertThat(this.credential(target).passwordChangeRequired()).isTrue();
            assertThat(this.set(actor, target, SECOND, false)).isEqualTo(200);

            AuthenticationInfo stored = this.credential(target);
            assertThat(stored.passwordChangeRequired()).isFalse();
            assertThat(this.encoder.matches(SECOND, stored.passwordHash())).isTrue();
            assertThat(this.encoder.matches(FIRST, stored.passwordHash())).isFalse();
        }
    }

    /// Given: a System Operator with a Deny for one person.
    /// Expect: the Deny applies to them as to anyone.
    @Tag("testcase:PEOPLE-TC-0235:Upcq7dEO")
    @Tag("requirement:USER-FR-0009")
    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = { "request", "object" })
    @DisplayName("[#737] keeps a Deny in force for a System Operator")
    void shouldRefuseWhenDenyCoversSystemOperator(String scope) {
        UUID target = this.person();
        UUID deny = this.statement(
            scope.equals("request")
                ? request(unique("deny"), "deny", "*", "/api/v0/users/" + target + "/password")
                : object(
                      unique("deny"),
                      "deny",
                      "POST",
                      "/api/v0/users/[^/]+/password",
                      "object.username == \"" + this.username(target) + "\""
                  )
        );
        UUID actor = this.person(
            this.installed.role("system-operator"),
            this.role(this.instance, unique("denied"), deny)
        );
        AuthenticationInfo before = this.credential(target);

        int checked = this.check(actor, target);
        int changed = this.set(actor, target, FIRST, true);

        int refused = scope.equals("request") ? 403 : 404;
        assertThat(List.of(checked, changed)).containsExactly(refused, refused);
        assertThat(this.credential(target)).isEqualTo(before);
    }

    /// Given: the protected System User and people who are suspended or disabled.
    /// Expect: a System Operator cannot set their passwords.
    @Tag("testcase:PEOPLE-TC-0236:F4UOnLcS")
    @Tag("requirement:USER-FR-0009")
    @Test
    @DisplayName("[#737] keeps ineligible targets closed to a System Operator")
    void shouldRefuseWhenTargetIsIneligible() {
        UUID suspended = this.person();
        UUID disabled = this.person();
        this.jdbc.update("update users set status = 'SUSPENDED' where id = ?", suspended);
        this.jdbc.update("update users set status = 'DISABLED' where id = ?", disabled);
        UUID system = Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );

        for (UUID target : List.of(system, suspended, disabled)) {
            AuthenticationInfo before = this.credential(target);

            assertThat(this.check(this.operator, target)).isEqualTo(404);
            assertThat(this.set(this.operator, target, FIRST, true)).isEqualTo(404);
            assertThat(this.credential(target)).isEqualTo(before);
        }
    }

    /// Given: an Administrator who is also a System Operator and keeps the same sign-in.
    /// Expect: after losing the Role, the sign-in no longer sets passwords.
    @Tag("requirement:USER-FR-0009")
    @Tag("testcase:PEOPLE-TC-0237:vtJnC32U")
    @Tag("requirement:AUTHORIZATION-BR-0016")
    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = { "role-from-person", "person-from-group", "role-from-group", "group-deleted" })
    @DisplayName("[#737] refuses who lost the System Operator Role with the same sign-in")
    void shouldRefuseWhenSystemOperatorRoleWasRemoved(String loss) {
        Actor actor = this.systemOperator(loss.equals("role-from-person") ? "directly" : "group");
        UUID target = this.person();
        String session = this.token(actor.person());
        assertThat(this.send(session, "POST", path(target), body(FIRST, false)).status()).isEqualTo(200);
        AuthenticationInfo before = this.credential(target);

        Removal removal = this.removal(loss, actor);
        assertThat(this.call(this.operator, removal.method(), removal.path(), removal.body()).status()).isLessThan(300);

        assertThat(this.send(session, "GET", path(target), null).status()).isEqualTo(403);
        assertThat(this.send(session, "POST", path(target), body(SECOND, false)).status()).isEqualTo(403);
        assertThat(this.credential(target)).isEqualTo(before);
    }

    /// Holds the lock that writers of access take, so that the removal waits for it first and the password change
    /// after it, having passed the checks that run before the lock.
    ///
    /// Given: a removal of the System Operator Role that is under way while a password is being set.
    /// Expect: the removal completes first and the password change is refused.
    @Tag("testcase:PEOPLE-TC-0238:M49bOzV4")
    @Tag("requirement:USER-FR-0009")
    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = { "role-from-person", "person-from-group", "role-from-group", "group-deleted" })
    @DisplayName("[#737] refuses a password change that waited for the removal of the Role")
    void shouldRefuseWhenRoleIsRemovedDuringChange(String loss) throws SQLException {
        Actor actor = this.systemOperator(loss.equals("role-from-person") ? "directly" : "group");
        UUID target = this.person();
        this.set(this.operator, target, FIRST, false);
        AuthenticationInfo before = this.credential(target);
        String session = this.token(target);
        Removal removal = this.removal(loss, actor);
        String operatorSignIn = this.token(this.operator);
        String actorSignIn = this.token(actor.person());

        CompletableFuture<Integer> removed;
        CompletableFuture<Integer> changed;
        try (Connection held = this.connections.getConnection()) {
            held.setAutoCommit(false);
            try (Statement lock = held.createStatement()) {
                lock.execute("select 1 from access_scopes where scope_type = 'INSTANCE' for update");
            }
            removed = CompletableFuture.supplyAsync(() ->
                this.send(operatorSignIn, removal.method(), removal.path(), removal.body()).status()
            );
            this.awaitWaiting(1);
            changed = CompletableFuture.supplyAsync(() ->
                this.send(actorSignIn, "POST", path(target), body(SECOND, false)).status()
            );
            this.awaitWaiting(2);
            held.rollback();
        }

        assertThat(removed.join()).isLessThan(300);
        assertThat(changed.join()).isEqualTo(403);
        assertThat(this.credential(target)).isEqualTo(before);
        assertThat(this.send(session, "GET", "/api/v0/me/settings", null).status()).isEqualTo(200);
    }

    /// The test holds the change of the actor's account uncommitted, so that the password request passes the checks
    /// that run before the lock and then has to wait for the actor's row.
    ///
    /// Given: a change that stops the actor signing in, under way while a password is being set. The Role stays.
    /// Expect: the change completes first and the password change is refused.
    @Tag("testcase:PEOPLE-TC-0242:WCKVTeke")
    @Tag("requirement:USER-FR-0009")
    @ParameterizedTest(name = "{0}")
    @ValueSource(
        strings = {
            "status = 'RETAINED', retained_at = now()",
            "status = 'TOMBSTONE', tombstoned_at = now(), username = null, first_name = null, last_name = null," +
                " password_hash = null, password_change_required = false, credential_revision = 0",
            "status = 'SUSPENDED'",
            "status = 'DISABLED'",
            "credential_revision = credential_revision + 1",
            "credential_revision = credential_revision + 1, password_change_required = true",
            "password_change_required = true",
        }
    )
    @DisplayName("[#737] refuses a password change that waited for a change of the actor's account")
    void shouldRefuseWhenActorCanNoLongerAuthenticate(String change) throws SQLException {
        Actor actor = this.systemOperator("directly");
        UUID target = this.person();
        this.set(this.operator, actor.person(), FIRST, false);
        this.set(this.operator, target, FIRST, false);
        AuthenticationInfo before = this.credential(target);
        String session = this.token(target);
        String actorSignIn = this.token(actor.person());
        int history = this.history(target);

        CompletableFuture<Integer> changed;
        try (Connection held = this.connections.getConnection()) {
            held.setAutoCommit(false);
            try (Statement update = held.createStatement()) {
                update.executeUpdate("update users set " + change + " where id = '" + actor.person() + "'");
            }
            changed = CompletableFuture.supplyAsync(() ->
                this.send(actorSignIn, "POST", path(target), body(SECOND, false)).status()
            );
            this.awaitWaiting(1);
            held.commit();
        }

        assertThat(changed.join()).isEqualTo(403);
        assertThat(this.credential(target)).isEqualTo(before);
        assertThat(this.history(target)).isEqualTo(history);
        assertThat(this.send(session, "GET", "/api/v0/me/settings", null).status()).isEqualTo(200);
    }

    /// Given: two signed-in System Operators who set each other's password, both let in before either change.
    /// Expect: the first change ends the other actor's credential, so the other change is refused.
    @Tag("testcase:PEOPLE-TC-0243:qa1J_Gpk")
    @Tag("requirement:USER-FR-0009")
    @Tag("requirement:USER-AC-0012")
    @Test
    @DisplayName("[#737] lets only one of two System Operators who set each other's password succeed")
    void shouldRefuseOneWhenActorsSetEachOthersPassword() throws SQLException {
        UUID left = this.systemOperator("directly").person();
        UUID right = this.systemOperator("directly").person();
        this.set(this.operator, left, FIRST, false);
        this.set(this.operator, right, FIRST, false);
        AuthenticationInfo leftBefore = this.credential(left);
        AuthenticationInfo rightBefore = this.credential(right);
        String leftSignIn = this.token(left);
        String rightSignIn = this.token(right);

        CompletableFuture<Integer> byLeft;
        CompletableFuture<Integer> byRight;
        try (Connection held = this.connections.getConnection()) {
            held.setAutoCommit(false);
            try (Statement lock = held.createStatement()) {
                lock.execute("select 1 from access_scopes where scope_type = 'INSTANCE' for update");
            }
            byLeft = CompletableFuture.supplyAsync(() ->
                this.send(leftSignIn, "POST", path(right), body(SECOND, false)).status()
            );
            byRight = CompletableFuture.supplyAsync(() ->
                this.send(rightSignIn, "POST", path(left), body(SECOND, false)).status()
            );
            this.awaitWaiting(2);
            held.rollback();
        }

        assertThat(List.of(byLeft.join(), byRight.join())).containsExactlyInAnyOrder(200, 403);
        boolean leftWon = byLeft.join() == 200;
        assertThat(this.credential(leftWon ? left : right)).isEqualTo(leftWon ? leftBefore : rightBefore);
        assertThat(this.credential(leftWon ? right : left)).isNotEqualTo(leftWon ? rightBefore : leftBefore);
    }

    /// Given: a manager with password Allows who has a Role coded system-operator in an Organization and in a Project.
    /// Expect: neither counts as the System Operator Role of the Instance.
    @Tag("requirement:USER-FR-0009")
    @Tag("testcase:PEOPLE-TC-0239:vsFamqkr")
    @Tag("requirement:AUTHORIZATION-BR-0035")
    @Test
    @DisplayName("[#737] ignores a system-operator code of an Organization or a Project")
    void shouldRefuseWhenRoleCodeBelongsToAnotherScope() {
        UUID manager = this.person(this.passwordManager());
        for (Place place : List.of(this.organization, this.project)) {
            UUID role = this.role(place, "system-operator");
            assertThat(this.grant(place.administrator(), place, manager, role).status()).isEqualTo(200);
        }
        UUID target = this.person();

        assertThat(this.check(manager, target)).isEqualTo(403);
        assertThat(this.set(manager, target, FIRST, true)).isEqualTo(403);
        assertThat(this.credential(target).passwordHash()).isNull();
    }

    /// Given: an Administrator without the System Operator Role.
    /// Expect: the password restriction does not reach other changes of access.
    @Tag("testcase:PEOPLE-TC-0241:i-mfx6wy")
    @Tag("requirement:AUTHORIZATION-FR-0017")
    @Test
    @DisplayName("[#737] leaves the other access changes of an Administrator as they were")
    void shouldManageAccessWhenActorIsAdministrator() {
        UUID role = this.installed.role("administrator");
        UUID person = this.person();
        UUID group = this.create(
            this.administrator,
            this.instance,
            "groups",
            Map.of("code", unique("admins"), "displayName", "Admins", "roleIds", List.of(role))
        );

        assertThat(this.changePerson(this.administrator, person, Map.of("roleIds", List.of(role))).status()).isEqualTo(
            200
        );
        assertThat(
            this.changePerson(
                this.administrator,
                person,
                Map.of("groupIds", List.of(this.installed.group(GLOBAL), group))
            ).status()
        ).isEqualTo(200);
        // Deleting a Group that holds the Administrator Role was refused before this restriction too.
        UUID plain = this.create(
            this.administrator,
            this.instance,
            "groups",
            Map.of("code", unique("plain"), "displayName", "Plain")
        );
        Answer deleted = this.call(this.administrator, "DELETE", this.instance.at("groups/" + plain), null);
        assertThat(deleted.status()).as(deleted.json().toString()).isLessThan(300);
    }

    /// The actor of one scenario and the Group that gives them the Role, when a Group does.
    private record Actor(UUID person, UUID group) {}

    private record Removal(String method, String path, @Nullable Object body) {}

    /// Creates an Administrator who is also a System Operator, with the Role coming from the named source.
    private Actor systemOperator(String source) {
        UUID administratorRole = this.installed.role("administrator");
        UUID operatorRole = this.installed.role("system-operator");
        if (source.equals("directly")) {
            return new Actor(this.person(administratorRole, operatorRole), new UUID(0, 0));
        }
        UUID person = this.person(administratorRole);
        if (source.equals("parent-role")) {
            UUID parent = this.create(
                this.operator,
                this.instance,
                "roles",
                Map.of("code", unique("parent"), "displayName", "Parent", "roleIds", List.of(operatorRole))
            );
            this.change(person, Map.of("roleIds", List.of(administratorRole, parent)));
            return new Actor(person, new UUID(0, 0));
        }
        UUID group = this.create(
            this.operator,
            this.instance,
            "groups",
            Map.of("code", unique("operators"), "displayName", "Operators", "roleIds", List.of(operatorRole))
        );
        UUID joined = group;
        if (source.equals("child-group")) {
            // A member of a Group inherits what its child Groups have.
            joined = this.create(
                this.operator,
                this.instance,
                "groups",
                Map.of("code", unique("parent"), "displayName", "Parent", "groupIds", List.of(group))
            );
        }
        this.change(person, Map.of("groupIds", List.of(this.installed.group(GLOBAL), joined)));
        return new Actor(person, group);
    }

    private Removal removal(String loss, Actor actor) {
        return switch (loss) {
            case "role-from-person" -> new Removal(
                "PATCH",
                this.instance.at("users/" + actor.person()),
                Map.of("roleIds", List.of(this.installed.role("administrator")))
            );
            case "person-from-group" -> new Removal(
                "PATCH",
                this.instance.at("users/" + actor.person()),
                Map.of("groupIds", List.of(this.installed.group(GLOBAL)))
            );
            case "role-from-group" -> new Removal(
                "PATCH",
                this.instance.at("groups/" + actor.group()),
                Map.of("roleIds", List.of())
            );
            default -> new Removal("DELETE", this.instance.at("groups/" + actor.group()), null);
        };
    }

    private void awaitWaiting(int count) {
        await()
            .atMost(Duration.ofSeconds(30))
            .until(
                () ->
                    this.jdbc.queryForObject(
                        "select count(*) from pg_stat_activity where datname = current_database()" +
                            " and wait_event_type = 'Lock'",
                        Integer.class
                    ),
                waiting -> waiting != null && waiting >= count
            );
    }

    private void change(UUID person, Map<String, ?> body) {
        assertThat(this.changePerson(this.operator, person, body).status()).isEqualTo(200);
    }

    private Answer changePerson(UUID by, UUID person, Map<String, ?> body) {
        return this.call(by, "PATCH", this.instance.at("users/" + person), body);
    }

    private UUID statement(Map<String, Object> statement) {
        return this.create(this.operator, this.instance, "statements", statement);
    }

    /// Creates a Role of the Instance that allows the permission check, the change and every target.
    private UUID passwordManager() {
        return this.role(
            this.instance,
            unique("password-manager"),
            this.statement(request(unique("check"), "allow", "GET", "/api/v0/users/[^/]+/password")),
            this.statement(request(unique("set"), "allow", "POST", "/api/v0/users/[^/]+/password")),
            this.statement(object(unique("target"), "allow", "POST", "/api/v0/users/[^/]+/password", "true"))
        );
    }

    private static String path(UUID target) {
        return "/api/v0/users/" + target + "/password";
    }

    private static Map<String, Object> body(String password, boolean temporary) {
        return Map.of("password", password, "changeRequired", temporary);
    }

    private int check(UUID by, UUID target) {
        return this.get(by, path(target)).status();
    }

    private int set(UUID by, UUID target, String password, boolean temporary) {
        return this.call(by, "POST", path(target), body(password, temporary)).status();
    }

    private AuthenticationInfo credential(UUID id) {
        return this.users.findForAuthentication(id).orElseThrow();
    }

    private int history(UUID target) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                "select count(*) from audit_logs where entity_id::text = ?",
                Integer.class,
                target.toString()
            )
        );
    }
}
