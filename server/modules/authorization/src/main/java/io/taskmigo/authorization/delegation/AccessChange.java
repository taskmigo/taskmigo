package io.taskmigo.authorization.delegation;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.StatementTargetPaths;
import io.taskmigo.authorization.ui.UiResourcePattern;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/// Compares what a Role, Group or User has before and after a change, and says what the change gives.
///
/// Conditions cannot be compared, so an Allow counts as if its condition were true, and a Deny keeps access away only
/// when it certainly covers it. A condition that asks for Roles may change its answer when Roles come or go. Where the
/// comparison is not exact, the change gives more and never less.
public final class AccessChange {

    private static final String EVERY_METHOD = "*";

    private final AccessScope accessScope;
    private final AccessState before;
    private final AccessState after;
    private final StatementTargetPaths paths = new StatementTargetPaths();
    private final Map<UUID, Boolean> roleConditions = new HashMap<>();
    private final List<StatementInfo> given;

    /// The codes of the Roles that come or go.
    private final Set<String> changedRoles;

    /// The Allows that come, or whose condition may only now be met.
    private final List<StatementInfo> opened;

    /// The Denies that go, or whose condition may no longer be met, where that may give access.
    private final List<StatementInfo> lifted;

    /// The Statements that somebody else may have and whose condition may have another answer now. No Deny of the
    /// changed Role or Group keeps those people away.
    private final List<StatementInfo> switchedForOthers;

    /// @param accessScope the access scope in which the change happens
    public AccessChange(AccessScope accessScope, AccessState before, AccessState after) {
        this.accessScope = accessScope;
        this.before = before;
        this.after = after;
        this.given = missingIn(after.statements(), before.statements());
        this.changedRoles = Stream.concat(
            missingIn(after.roles(), before.roles()).stream(),
            missingIn(before.roles(), after.roles()).stream()
        ).collect(Collectors.toUnmodifiableSet());
        List<StatementInfo> taken = missingIn(before.statements(), after.statements());
        List<StatementInfo> switched = this.switched();
        this.switchedForOthers = switched.stream().filter(before.roleConditions()::contains).toList();
        this.opened = Stream.concat(this.given.stream(), switched.stream())
            .filter(statement -> statement.effect() == Effect.ALLOW)
            .toList();
        this.lifted = Stream.concat(
            taken.stream().filter(this::mayGive),
            switched.stream().filter(statement -> this.switchedForOthers.contains(statement) || this.mayGive(statement))
        )
            .filter(statement -> statement.effect() == Effect.DENY)
            .toList();
    }

    /// Returns the access scope in which the change happens.
    public AccessScope accessScope() {
        return this.accessScope;
    }

    /// Returns whether the change gives anything, so that it needs delegation.
    public boolean givesAccess() {
        return (
            !this.givenRoles().isEmpty() || !this.given.isEmpty() || !this.opened.isEmpty() || !this.lifted.isEmpty()
        );
    }

    /// Returns the codes of the Roles that the change gives.
    public List<String> givenRoles() {
        return missingIn(this.after.roles(), this.before.roles()).stream().sorted().toList();
    }

    /// Returns the codes of the Statements that the change gives.
    public List<String> givenStatements() {
        return this.given.stream().map(StatementInfo::code).sorted().toList();
    }

    /// Returns whether a Statement that the change gives or takes a refusal from counts outside the access scope that
    /// owns it.
    public boolean reachesOtherScopes() {
        return Stream.of(this.given, this.opened, this.lifted)
            .flatMap(List::stream)
            .anyMatch(statement -> !statement.applicability().isOnly(statement.accessScope()));
    }

    /// Returns whether the change gives more delegation than the caller has. That is always so when somebody else may get
    /// delegation by a condition, because the limits of the caller do not hold for them.
    ///
    /// @param held every effective Statement of the caller
    public boolean expandsDelegation(Collection<StatementInfo> held) {
        List<UUID> own = held.stream().filter(AccessChange::delegates).map(StatementInfo::id).toList();
        List<StatementInfo> allows = this.opened.stream().filter(AccessChange::delegates).toList();
        boolean unknown = allows.stream().anyMatch(allow -> !own.contains(allow.id()));
        boolean leavesOutLimit =
            !allows.isEmpty() &&
            held
                .stream()
                .filter(statement -> delegates(statement) && statement.effect() == Effect.DENY)
                .anyMatch(limit -> !this.after.statements().containsKey(limit.id()));
        return (
            unknown ||
            leavesOutLimit ||
            Stream.concat(this.lifted.stream(), this.switchedForOthers.stream()).anyMatch(AccessChange::delegates)
        );
    }

    /// Returns whether the change gives permission to call an operation, or gives more of it. What the receiver could
    /// call before does not matter, because an Allow may be narrower than it looks: it may cover only some methods or
    /// addresses, or have a condition.
    ///
    /// @param method the method of the operation, or {@code *} for any
    /// @param template the path of the operation, where a name in braces stands for any single name
    /// @param unconditional tells whether the condition of a Statement is always true
    public boolean givesCall(String method, String template, Predicate<StatementInfo> unconditional) {
        boolean given =
            this.requests(this.opened, Effect.ALLOW).anyMatch(allow -> this.mayCoverRoute(allow, method, template)) ||
            this.requests(this.lifted, Effect.DENY).anyMatch(deny -> this.mayCoverRoute(deny, method, template));
        boolean givenToOthers = Stream.of(Effect.values())
            .flatMap(effect -> this.requests(this.switchedForOthers, effect))
            .anyMatch(statement -> this.mayCoverRoute(statement, method, template));
        if (givenToOthers) {
            return true;
        }
        return (
            given &&
            this.requests(this.after.statements().values(), Effect.DENY).noneMatch(
                deny ->
                    coversAll(deny, method) && unconditional.test(deny) && this.paths.coversAll(path(deny), template)
            )
        );
    }

    /// Returns the Statements whose condition may have another answer because Roles come or go. A User has them before
    /// and after. For a Role or Group, somebody else may have them, also when the Role or Group itself gets or loses
    /// them. Nobody's condition can mean one that is only created.
    private List<StatementInfo> switched() {
        Stream<StatementInfo> kept = this.after
            .statements()
            .values()
            .stream()
            .filter(statement -> this.before.statements().containsKey(statement.id()));
        return Stream.concat(kept, this.before.roleConditions().stream())
            .distinct()
            .filter(this::dependsOnChangedRoles)
            .toList();
    }

    /// Returns whether a condition may mean a Role that comes or goes. It sees only the Roles of the access scope that
    /// owns its Statement.
    private boolean dependsOnChangedRoles(StatementInfo statement) {
        return (
            !this.changedRoles.isEmpty() &&
            statement.accessScope().equals(this.accessScope) &&
            this.roleConditions.computeIfAbsent(statement.id(), _ ->
                RoleCondition.dependsOn(statement, this.changedRoles)
            )
        );
    }

    /// Returns the Request Statements with one effect that count in the access scope of the change.
    private Stream<StatementInfo> requests(Collection<StatementInfo> statements, Effect effect) {
        return statements
            .stream()
            .filter(statement -> statement.scope() == Scope.REQUEST && statement.effect() == effect)
            .filter(statement -> statement.applicability().covers(this.accessScope));
    }

    private boolean mayCoverRoute(StatementInfo statement, String method, String template) {
        return mayCover(statement, method) && this.paths.mayCover(path(statement), template);
    }

    /// Returns whether losing a Deny may give access. When everything else that counts is known, something is given only
    /// where an Allow remains and no other Deny refuses the same. Otherwise the holders of a Role or the members of a
    /// Group may have such an Allow from elsewhere, so the loss always counts.
    private boolean mayGive(StatementInfo deny) {
        return (
            !this.before.complete() ||
            this.after
                .statements()
                .values()
                .stream()
                .filter(allow -> this.allowsWhatWasDenied(allow, deny))
                .anyMatch(allow ->
                    this.after
                        .statements()
                        .values()
                        .stream()
                        .noneMatch(other -> this.refusesTheSame(other, deny, allow))
                )
        );
    }

    private boolean allowsWhatWasDenied(StatementInfo allow, StatementInfo deny) {
        return (
            allow.effect() == Effect.ALLOW &&
            allow.scope() == deny.scope() &&
            allow.applicability().meets(deny.applicability()) &&
            this.selectsSomeOf(allow, deny)
        );
    }

    /// Returns whether an Allow may select something that the Deny of the same scope selects.
    private boolean selectsSomeOf(StatementInfo allow, StatementInfo deny) {
        return deny.scope() == Scope.UI
            ? this.selectsSomeName(names(allow), names(deny))
            : mayCover(allow, method(deny)) && this.paths.overlap(path(allow), path(deny));
    }

    /// A Deny of an earlier name also denies the part under its new name.
    private boolean selectsSomeName(UiResourcePattern allowed, UiResourcePattern denied) {
        return (
            allowed.overlaps(denied) ||
            this.after
                .earlierNames()
                .entrySet()
                .stream()
                .anyMatch(
                    renamed ->
                        allowed.overlaps(UiResourcePattern.parse(renamed.getKey())) &&
                        renamed
                            .getValue()
                            .stream()
                            .anyMatch(earlier -> denied.overlaps(UiResourcePattern.parse(earlier)))
                )
        );
    }

    /// Returns whether a Statement certainly selects all that the Deny of the same scope selects.
    private boolean selectsAllOf(StatementInfo other, StatementInfo deny) {
        return deny.scope() == Scope.UI
            ? names(other).includes(names(deny))
            : coversAll(other, method(deny)) && this.paths.includes(path(other), path(deny));
    }

    /// Returns whether a remaining Deny certainly refuses all that the lost one refused of an Allow. Conditions are only
    /// equal when their text is, and when no function in them depends on the owner of the Statement.
    private boolean refusesTheSame(StatementInfo other, StatementInfo deny, StatementInfo allow) {
        return (
            other.effect() == Effect.DENY &&
            other.scope() == deny.scope() &&
            !this.dependsOnChangedRoles(other) &&
            other.policy().equals(deny.policy()) &&
            (other.accessScope().equals(deny.accessScope()) || !other.policy().contains("(")) &&
            (other.applicability().includes(allow.applicability()) ||
                other.applicability().includes(deny.applicability())) &&
            this.selectsAllOf(other, deny)
        );
    }

    private static boolean delegates(StatementInfo statement) {
        return statement.scope() == Scope.DELEGATION;
    }

    private static boolean mayCover(StatementInfo statement, String method) {
        return EVERY_METHOD.equals(method) || coversAll(statement, method);
    }

    private static boolean coversAll(StatementInfo statement, String method) {
        return EVERY_METHOD.equals(method(statement)) || method(statement).equals(method);
    }

    private static String method(StatementInfo statement) {
        return statement.target().requiredApi().method();
    }

    private static String path(StatementInfo statement) {
        return statement.target().requiredApi().path();
    }

    private static UiResourcePattern names(StatementInfo statement) {
        return UiResourcePattern.parse(statement.target().requiredUi().resource());
    }

    private static <T> List<T> missingIn(Map<UUID, T> all, Map<UUID, T> known) {
        return all
            .entrySet()
            .stream()
            .filter(entry -> !known.containsKey(entry.getKey()))
            .map(Map.Entry::getValue)
            .toList();
    }
}
