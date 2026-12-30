package io.taskmigo.authorization.delegation;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/access")
class AccessChangeUnitTest {

    private static final String LOG = "/api/v0/acl-logs";

    private final StatementInfo readUsers = statement(
        "read_users",
        Effect.ALLOW,
        "GET",
        "/api/v0/users",
        "return true;"
    );
    private final StatementInfo everything = statement("everything", Effect.ALLOW, "*", "/api/v0/.*", "return true;");
    private final StatementInfo noLog = statement("no_log", Effect.DENY, "*", LOG, "return true;");

    /// Given: something that has the same before and after, or less after.
    /// Expect: the change gives nothing.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("gives nothing when nothing new is there")
    void shouldGiveNothingWhenAccessStaysOrShrinks() {
        assertThat(change(role(this.readUsers), role(this.readUsers)).givesAccess()).isFalse();
        assertThat(change(role(this.readUsers, this.everything), role(this.readUsers)).givesAccess()).isFalse();
        assertThat(change(user(this.readUsers), user()).givesAccess()).isFalse();
    }

    /// Given: a Role without any Statement, a new Allow and a new Deny.
    /// Expect: each is given, because every effect counts, and each is named by its code.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0036")
    @DisplayName("gives new roles, allows and denies")
    void shouldGiveWhenRoleOrStatementIsNew() {
        AccessState withRole = new AccessState(Map.of(UUID.randomUUID(), "empty_role"), Map.of(), true);

        AccessChange role = change(user(), withRole);
        AccessChange statements = change(user(), user(this.readUsers, this.noLog));

        assertThat(role.givesAccess()).isTrue();
        assertThat(role.givenRoles()).containsExactly("empty_role");
        assertThat(statements.givesAccess()).isTrue();
        assertThat(statements.givenStatements()).containsExactly("no_log", "read_users");
    }

    /// Given: a User who loses a Deny and keeps an Allow for the same operations, or keeps only another one.
    /// Expect: the loss gives access only in the first case.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("gives a user what a removed deny refused while an allow remains")
    void shouldGiveWhenUserLosesDenyButKeepsAllow() {
        assertThat(change(user(this.everything, this.noLog), user(this.everything)).givesAccess()).isTrue();
        assertThat(change(user(this.readUsers, this.noLog), user(this.readUsers)).givesAccess()).isFalse();
        assertThat(change(user(this.everything, this.noLog), user()).givesAccess()).isFalse();
    }

    /// Given: a Role that loses a Deny alone, together with the Allow that it limits, or together with another Allow.
    /// Expect: each gives access, because holders of the Role may have an Allow from elsewhere. When nobody has the
    /// Role, it gives access only where the Role itself keeps such an Allow.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("always gives what a deny refused when a role in use loses it")
    void shouldGiveWhenRoleInUseLosesDeny() {
        AccessState unused = unused(this.everything, this.noLog);

        assertThat(change(role(this.noLog), role()).givesAccess()).isTrue();
        assertThat(change(role(this.everything, this.noLog), role()).givesAccess()).isTrue();
        assertThat(change(role(this.readUsers, this.noLog), role()).givesAccess()).isTrue();
        assertThat(change(unused, AccessState.NOTHING).givesAccess()).isFalse();
        assertThat(change(unused, role(this.everything)).givesAccess()).isTrue();
    }

    /// Given: a User with an Allow that counts in Organizations, who loses a Deny that counts elsewhere, or there too.
    /// Expect: the loss gives access only when both count in one access scope.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("compares where an allow and a removed deny count")
    void shouldGiveWhenAllowAndLostDenyMeet() {
        AccessScope organization = AccessScope.organization(UUID.randomUUID());
        StatementInfo allow = applying(this.everything, Applicability.exact(organization));
        Applicability organizations = Applicability.everyOf(AccessScope.Type.ORGANIZATION);
        Applicability projects = Applicability.everyOf(AccessScope.Type.PROJECT);

        assertThat(change(user(allow, applying(this.noLog, organizations)), user(allow)).givesAccess()).isTrue();
        assertThat(change(user(allow, applying(this.noLog, Applicability.ALL)), user(allow)).givesAccess()).isTrue();
        assertThat(change(user(allow, applying(this.noLog, projects)), user(allow)).givesAccess()).isFalse();
        assertThat(change(user(allow, this.noLog), user(allow)).givesAccess()).isFalse();
    }

    /// Given: a User who loses a Deny and keeps another one, which refuses the same, less, or under another condition.
    /// Expect: nothing is given only when the other one certainly refuses the same.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("gives nothing when another deny refuses the same")
    void shouldGiveNothingWhenSameDenyRemains() {
        String condition = "return principal.username == \"a\";";
        String function = "return \"a\" in rolesOfUsers([principal.id]);";
        StatementInfo lost = statement("lost", Effect.DENY, "GET", LOG, condition);
        StatementInfo same = statement("same", Effect.DENY, "*", "/api/v0/.*", condition);
        StatementInfo narrower = statement("narrower", Effect.DENY, "GET", "/api/v0/acl-logs/a", condition);
        StatementInfo otherMethod = statement("other_method", Effect.DENY, "POST", LOG, condition);
        StatementInfo otherCondition = statement("other", Effect.DENY, "*", LOG, "return true && false;");
        StatementInfo elsewhere = applying(same, Applicability.everyOf(AccessScope.Type.PROJECT));
        StatementInfo lostFunction = statement("lost_function", Effect.DENY, "GET", LOG, function);
        StatementInfo sameFunction = statement("same_function", Effect.DENY, "GET", LOG, function);
        StatementInfo foreignFunction = ownedBy(sameFunction, AccessScope.organization(UUID.randomUUID()));

        assertThat(this.loses(lost, same)).isFalse();
        assertThat(this.loses(lost, narrower)).isTrue();
        assertThat(this.loses(lost, otherMethod)).isTrue();
        assertThat(this.loses(lost, otherCondition)).isTrue();
        assertThat(this.loses(lost, elsewhere)).isTrue();
        assertThat(this.loses(lostFunction, sameFunction)).isFalse();
        assertThat(this.loses(lostFunction, foreignFunction)).isTrue();
    }

    /// Given: a broad Allow that comes alone, with an unconditional Deny, with a conditional one, and with one that
    /// covers only one method.
    /// Expect: only the unconditional Deny for every method keeps the operation away.
    @Tag("testcase:ACCESS-TC-0091:uYGEREpT")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("counts only a certain deny against a broad allow")
    void shouldGiveCallWhenDenyIsUncertain() {
        StatementInfo conditional = statement(
            "sometimes",
            Effect.DENY,
            "*",
            LOG,
            "return principal.username == \"a\";"
        );
        StatementInfo oneMethod = statement("get_only", Effect.DENY, "GET", LOG, "return true;");
        StatementInfo elsewhere = applying(this.noLog, Applicability.everyOf(AccessScope.Type.PROJECT));

        assertThat(givesLog(user(), user(this.everything))).isTrue();
        assertThat(givesLog(user(), user(this.everything, this.noLog))).isFalse();
        assertThat(givesLog(user(), user(this.everything, conditional))).isTrue();
        assertThat(givesLog(user(), user(this.everything, oneMethod))).isTrue();
        assertThat(givesLog(user(), user(this.everything, elsewhere))).isTrue();
    }

    /// Given: a Role with a broad Allow that gets an ordinary one, and people who can already call a kept operation a
    /// little: with one method, or under a condition.
    /// Expect: the ordinary Allow does not give the kept operation. A wider Allow does, whatever was possible before.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("counts more of an operation that was partly possible")
    void shouldGiveCallWhenLittleOfItWasPossibleBefore() {
        StatementInfo oneMethod = statement("reads_log", Effect.ALLOW, "GET", LOG, "return true;");
        StatementInfo never = statement("never", Effect.ALLOW, "*", LOG, "return false;");

        assertThat(givesLog(role(this.everything), role(this.everything, this.readUsers))).isFalse();
        assertThat(givesLog(user(oneMethod), user(oneMethod, this.everything))).isTrue();
        assertThat(givesLog(user(never), user(never, this.everything))).isTrue();
        assertThat(givesLog(user(oneMethod), user(oneMethod))).isFalse();
    }

    /// Given: a Deny on a kept operation that goes away, alone or in favor of another one.
    /// Expect: the operation is given, unless a Deny that is always true still refuses all of it.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("gives the operation when its deny goes away")
    void shouldGiveCallWhenDenyIsRemoved() {
        StatementInfo another = statement("another", Effect.DENY, "*", LOG, "return true;");

        assertThat(givesLog(user(this.everything, this.noLog), user(this.everything))).isTrue();
        assertThat(givesLog(role(this.noLog), role())).isTrue();
        assertThat(givesLog(role(this.everything, this.noLog), role())).isTrue();
        assertThat(givesLog(role(this.noLog), role(another))).isFalse();
    }

    /// Given: a User who keeps an Allow and a Deny whose conditions ask for one Role, and who gets or loses that Role or
    /// another one.
    /// Expect: the Allow is given with its Role, the Deny goes away with its Role, and another Role changes neither. A
    /// condition that compares the whole list changes with any Role.
    @Tag("testcase:ACCESS-TC-0094:JoZKxhzE")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("counts a condition that a role may switch")
    void shouldGiveWhenRoleSwitchesCondition() {
        String auditor = "return \"auditor\" in rolesOfUsers([principal.id]);";
        StatementInfo auditorReads = statement("auditor_reads", Effect.ALLOW, "GET", LOG, auditor);
        StatementInfo auditorStays = statement("auditor_stays", Effect.DENY, "*", LOG, auditor);
        String only = "return rolesOfUsers([principal.id]) == [\"auditor\"];";
        StatementInfo onlyAuditor = statement("only_auditor", Effect.ALLOW, "GET", LOG, only);
        StatementInfo partOfName = statement("other_name", Effect.ALLOW, "GET", LOG, auditor.replace("aud", "sub-aud"));
        StatementInfo escaped = statement("escaped", Effect.ALLOW, "GET", LOG, auditor.replace("aud", "\\u0061ud"));
        StatementInfo foreign = ownedBy(auditorReads, AccessScope.organization(UUID.randomUUID()));

        assertThat(givesLog(user(auditorReads), withRole("auditor", auditorReads))).isTrue();
        assertThat(givesLog(user(escaped), withRole("auditor", escaped))).isTrue();
        assertThat(givesLog(user(onlyAuditor), withRole("other", onlyAuditor))).isTrue();
        assertThat(givesLog(withRole("other", onlyAuditor), user(onlyAuditor))).isTrue();
        assertThat(givesLog(user(partOfName), withRole("auditor", partOfName))).isFalse();
        assertThat(givesLog(user(auditorReads), withRole("other", auditorReads))).isFalse();
        assertThat(givesLog(user(foreign), withRole("auditor", foreign))).isFalse();
        assertThat(givesLog(user(auditorReads), user(auditorReads))).isFalse();

        AccessState denied = withRole("auditor", this.everything, auditorStays);
        assertThat(givesLog(denied, user(this.everything, auditorStays))).isTrue();
        assertThat(givesLog(denied, user(this.everything, auditorStays, this.noLog))).isFalse();
        assertThat(change(withRole("auditor", auditorStays), user(auditorStays)).givesAccess()).isFalse();
        assertThat(
            change(withRole("other", this.everything, auditorStays), user(this.everything, auditorStays)).givesAccess()
        ).isFalse();
    }

    /// Given: an Allow or a Deny whose condition asks for a Role, which somebody else may have, and a Role in use or
    /// without holders that gets a child Role, loses it, or is deleted.
    /// Expect: the Allow counts when the asked Role comes or goes, and so does the Deny. The change may give or take the
    /// same Statement or have a Deny itself, and hides nothing with that. Without such a Statement, a Role that nobody
    /// has gives nothing.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("counts a condition that somebody else may have")
    void shouldGiveWhenHoldersMayHaveSwitchedCondition() {
        String asks = "return \"auditor\" in rolesOfUsers([principal.id]);";
        StatementInfo reads = statement("reads", Effect.ALLOW, "GET", LOG, asks);
        StatementInfo stays = statement("stays", Effect.DENY, "GET", LOG, asks);
        UUID auditor = UUID.randomUUID();

        for (StatementInfo known : List.of(reads, stays)) {
            for (boolean unused : List.of(true, false)) {
                AccessState without = new AccessState(Map.of(), Map.of(), unused, List.of(known));
                AccessState with = without.including(auditor, "auditor");
                AccessState own = new AccessState(Map.of(), byId(known), unused, List.of(known));

                assertThat(givesLog(without, with)).as(known.code()).isTrue();
                assertThat(givesLog(with, without)).as(known.code()).isTrue();
                assertThat(givesLog(with, AccessState.NOTHING)).as(known.code()).isTrue();
                assertThat(givesLog(with, own)).as(known.code()).isTrue();
                assertThat(givesLog(own, with)).as(known.code()).isTrue();
                AccessState denied = new AccessState(Map.of(), byId(this.noLog), unused, List.of(known));
                assertThat(givesLog(denied, denied.including(auditor, "auditor")))
                    .as(known.code())
                    .isTrue();
                assertThat(givesLog(without, without.including(auditor, "other")))
                    .as(known.code())
                    .isFalse();
            }
        }
        assertThat(givesLog(user().including(auditor, "auditor"), AccessState.NOTHING)).isFalse();
    }

    /// Given: Allows for one method, for a pattern of addresses, for an Object, and for another access scope.
    /// Expect: a Request Allow that applies here gives the operation; the others do not.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("reads methods, address patterns and scopes of an allow")
    void shouldGiveCallWhenAllowCoversOperation() {
        StatementInfo pattern = statement("pattern", Effect.ALLOW, "GET", "/api/v0/a.*", "return false;");
        StatementInfo object = new StatementInfo(
            UUID.randomUUID(),
            "object",
            null,
            Effect.ALLOW,
            Scope.OBJECT,
            new TargetInfo(new ApiInfo("*", LOG)),
            "true"
        );
        StatementInfo projects = applying(this.everything, Applicability.everyOf(AccessScope.Type.PROJECT));

        assertThat(givesLog(user(), user(pattern))).isTrue();
        assertThat(change(user(), user(pattern)).givesCall("POST", LOG, AccessChangeUnitTest::always)).isFalse();
        assertThat(givesLog(user(), user(object))).isFalse();
        assertThat(givesLog(user(), user(projects))).isFalse();
    }

    /// Given: Statements of the Instance that count there alone, everywhere, and in every Project.
    /// Expect: giving one that counts elsewhere, or taking such a Deny away, reaches other access scopes.
    @Tag("testcase:ACCESS-TC-0105:KPihoXZz")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("tells whether a change reaches other access scopes")
    void shouldReachOtherScopesWhenStatementCountsElsewhere() {
        StatementInfo everywhere = applying(this.readUsers, Applicability.ALL);
        StatementInfo denyInProjects = applying(this.noLog, Applicability.everyOf(AccessScope.Type.PROJECT));

        assertThat(change(role(), role(this.readUsers)).reachesOtherScopes()).isFalse();
        assertThat(change(role(), role(everywhere)).reachesOtherScopes()).isTrue();
        assertThat(change(role(everywhere), role(everywhere)).reachesOtherScopes()).isFalse();
        assertThat(change(role(denyInProjects), role()).reachesOtherScopes()).isTrue();
    }

    /// Given: a caller who has one Delegation Allow and one Delegation Deny that limits it.
    /// Expect: passing on both is no more than they have. Another Allow, the Allow without its limit, and removing a
    /// limit are more.
    @Tag("testcase:ACCESS-TC-0105:KPihoXZz")
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0038")
    @DisplayName("tells whether a change passes on more delegation than the caller has")
    void shouldExpandDelegationWhenLimitIsLeftOut() {
        StatementInfo allow = delegation("may_give", Effect.ALLOW);
        StatementInfo limit = delegation("may_not_give", Effect.DENY);
        StatementInfo own = delegation("made_up", Effect.ALLOW);
        List<StatementInfo> held = List.of(this.readUsers, allow, limit);

        assertThat(change(role(), role(allow, limit)).expandsDelegation(held)).isFalse();
        assertThat(change(role(), role(limit)).expandsDelegation(held)).isFalse();
        assertThat(change(role(), role(this.readUsers)).expandsDelegation(held)).isFalse();
        assertThat(change(role(), role(allow)).expandsDelegation(held)).isTrue();
        assertThat(change(role(), role(own, limit)).expandsDelegation(held)).isTrue();
        assertThat(change(role(limit), role()).expandsDelegation(held)).isTrue();

        // Somebody else may have the Allow, and the limit of this Role does not hold for them.
        StatementInfo asks = new StatementInfo(
            UUID.randomUUID(),
            "auditors_may_give",
            null,
            Effect.ALLOW,
            Scope.DELEGATION,
            allow.target(),
            "return \"auditor\" in rolesOfUsers([principal.id]);"
        );
        AccessState limited = new AccessState(Map.of(), byId(limit), false, List.of(asks));
        AccessState withAuditor = limited.including(UUID.randomUUID(), "auditor");
        assertThat(change(limited, withAuditor).expandsDelegation(List.of(allow, limit, asks))).isTrue();
    }

    private boolean loses(StatementInfo lost, StatementInfo kept) {
        return change(user(this.everything, lost, kept), user(this.everything, kept)).givesAccess();
    }

    /// Given: a new UI Allow.
    /// Expect: the change gives access, and the Statement is named by its code.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0036")
    @DisplayName("gives access with a new UI allow")
    void givingAUiAllowGivesAccess() {
        AccessChange change = change(user(), user(ui("see_tickets", Effect.ALLOW, "tickets.*")));

        assertThat(change.givesAccess()).isTrue();
        assertThat(change.givenStatements()).containsExactly("see_tickets");
    }

    /// Given: a User who loses a UI Deny and keeps a UI Allow that shows a part which the Deny hid, or only other parts.
    /// Expect: the loss gives access only in the first case. A Role in use may get the Allow from elsewhere, so its loss
    /// of a Deny always gives.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("gives a user what a removed UI deny hid while a UI allow remains")
    void removingAUiDenyBehindAUiAllowGivesAccess() {
        StatementInfo everyTicket = ui("see_tickets", Effect.ALLOW, "tickets.*");
        StatementInfo noEdit = ui("no_edit", Effect.DENY, "tickets.*.actions.edit");
        StatementInfo seePeople = ui("see_people", Effect.ALLOW, "people.*");

        assertThat(change(user(everyTicket, noEdit), user(everyTicket)).givesAccess()).isTrue();
        assertThat(change(user(seePeople, noEdit), user(seePeople)).givesAccess()).isFalse();
        assertThat(change(user(this.everything, noEdit), user(this.everything)).givesAccess()).isFalse();
        assertThat(change(role(noEdit), role()).givesAccess()).isTrue();
    }

    /// Given: a User who loses a UI Deny that another remaining one covers, or that another one covers only in part.
    /// Expect: the loss gives nothing only when everything it hid stays hidden.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("gives nothing when a remaining UI deny hides the same")
    void removingAUiDenyCoveredByAnotherGivesNothing() {
        StatementInfo everyTicket = ui("see_tickets", Effect.ALLOW, "tickets.*");
        StatementInfo noTickets = ui("no_tickets", Effect.DENY, "tickets.*");
        StatementInfo noPage = ui("no_page", Effect.DENY, "tickets.page");

        assertThat(change(user(everyTicket, noTickets, noPage), user(everyTicket, noTickets)).givesAccess()).isFalse();
        assertThat(change(user(everyTicket, noTickets, noPage), user(everyTicket, noPage)).givesAccess()).isTrue();
    }

    /// Given: a UI Deny of a part's old name that goes, while an Allow of its new name stays.
    /// Expect: it gives access, and without the rename it would give nothing.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @Tag("testcase:ACCESS-TC-0189:IhX3czEX")
    @DisplayName("counts lifting a UI deny of an old name as giving access")
    void liftingAUiDenyOfAnOldNameGivesAccess() {
        StatementInfo edit = ui("see_edit", Effect.ALLOW, "tickets.detail.actions.edit");
        StatementInfo noEdit = ui("no_old_edit", Effect.DENY, "tickets.edit");
        Map<String, List<String>> renames = Map.of("tickets.detail.actions.edit", List.of("tickets.edit"));

        assertThat(change(user(edit, noEdit), user(edit).withEarlierNames(renames)).givesAccess()).isTrue();
        assertThat(change(user(edit, noEdit), user(edit)).givesAccess()).isFalse();
    }

    /// Given: a new UI Allow of everything.
    /// Expect: it gives no operation, so delegation of an operation is not asked for.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0040")
    @DisplayName("confers no operation with a UI allow")
    void aUiAllowConfersNoApiCall() {
        AccessChange change = change(user(), user(ui("see_all", Effect.ALLOW, "*")));

        assertThat(change.givesCall("*", LOG, AccessChangeUnitTest::always)).isFalse();
    }

    /// Given: a kept UI Allow whose condition asks for a Role, and a change that gives that Role or another one.
    /// Expect: the change gives access only for the Role that the condition asks for.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0037")
    @DisplayName("counts a UI condition that asks for a role which comes")
    void aUiConditionThatAsksForARoleIsSwitched() {
        StatementInfo leads = ui(
            "leads_only",
            Effect.ALLOW,
            "tickets.*",
            "return \"lead\" in rolesOfUsers([principal.id]);"
        );

        assertThat(change(user(leads), withRole("lead", leads)).givesAccess()).isTrue();
        assertThat(change(user(), user()).givesAccess()).isFalse();
    }

    private static StatementInfo ui(String code, Effect effect, String resource) {
        return ui(code, effect, resource, "return true;");
    }

    private static StatementInfo ui(String code, Effect effect, String resource, String policy) {
        return new StatementInfo(UUID.randomUUID(), code, null, effect, Scope.UI, TargetInfo.ofUi(resource), policy);
    }

    private static boolean givesLog(AccessState before, AccessState after) {
        return change(before, after).givesCall("*", LOG, AccessChangeUnitTest::always);
    }

    private static boolean always(StatementInfo statement) {
        return statement.policy().equals("return true;");
    }

    private static AccessChange change(AccessState before, AccessState after) {
        return new AccessChange(AccessScope.INSTANCE, before, after);
    }

    private static AccessState role(StatementInfo... statements) {
        return new AccessState(Map.of(), byId(statements), false);
    }

    private static AccessState withRole(String code, StatementInfo... statements) {
        return user(statements).including(UUID.randomUUID(), code);
    }

    /// A Role that nobody has, so nothing else can contribute.
    private static AccessState unused(StatementInfo... statements) {
        return user(statements);
    }

    private static AccessState user(StatementInfo... statements) {
        return new AccessState(Map.of(), byId(statements), true);
    }

    private static Map<UUID, StatementInfo> byId(StatementInfo... statements) {
        return Arrays.stream(statements).collect(Collectors.toMap(StatementInfo::id, Function.identity()));
    }

    private static StatementInfo delegation(String code, Effect effect) {
        return new StatementInfo(
            UUID.randomUUID(),
            code,
            null,
            effect,
            Scope.DELEGATION,
            new TargetInfo(new ApiInfo("*", "/api/v0/.*")),
            "return true;"
        );
    }

    private static StatementInfo statement(String code, Effect effect, String method, String path, String policy) {
        return new StatementInfo(
            UUID.randomUUID(),
            code,
            null,
            effect,
            Scope.REQUEST,
            new TargetInfo(new ApiInfo(method, path)),
            policy
        );
    }

    private static StatementInfo applying(StatementInfo statement, Applicability applicability) {
        return copy(statement, statement.accessScope(), applicability);
    }

    private static StatementInfo ownedBy(StatementInfo statement, AccessScope owner) {
        return copy(statement, owner, statement.applicability());
    }

    private static StatementInfo copy(StatementInfo statement, AccessScope owner, Applicability applicability) {
        return new StatementInfo(
            statement.id(),
            statement.code(),
            null,
            statement.effect(),
            statement.scope(),
            statement.target(),
            statement.policy(),
            owner,
            applicability
        );
    }
}
