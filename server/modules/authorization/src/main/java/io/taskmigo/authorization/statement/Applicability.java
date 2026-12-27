package io.taskmigo.authorization.statement;

import io.taskmigo.authorization.core.AccessScope;
import java.util.Locale;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/// Says in which access scopes a Statement counts. It never says who has the Statement.
///
/// @param scope the only access scope for {@link Kind#EXACT}, otherwise null
/// @param scopeType the type of the access scopes for {@link Kind#SCOPE_TYPE}, otherwise null
public record Applicability(Kind kind, @Nullable AccessScope scope, AccessScope.@Nullable Type scopeType) {
    /// The Statement counts in every access scope.
    public static final Applicability ALL = new Applicability(Kind.ALL, null, null);

    public Applicability {
        Objects.requireNonNull(kind, "kind");
        if ((kind == Kind.EXACT) == (scope == null) || (kind == Kind.SCOPE_TYPE) == (scopeType == null)) {
            throw new IllegalArgumentException("applicability does not fit its kind");
        }
    }

    /// Returns the applicability to one access scope.
    public static Applicability exact(AccessScope scope) {
        return new Applicability(Kind.EXACT, scope, null);
    }

    /// Returns the applicability to every access scope of one type.
    public static Applicability everyOf(AccessScope.Type type) {
        return new Applicability(Kind.SCOPE_TYPE, null, type);
    }

    /// Returns whether a Statement counts when an operation is decided in the access scope.
    public boolean covers(AccessScope target) {
        return switch (this.kind) {
            case EXACT -> target.equals(this.scope);
            case SCOPE_TYPE -> target.type() == this.scopeType;
            case ALL -> true;
        };
    }

    /// Returns whether an access scope may exist that both choose.
    public boolean meets(Applicability other) {
        return this.includes(other) || other.includes(this);
    }

    /// Returns whether this chooses every access scope that the other one chooses.
    public boolean includes(Applicability other) {
        return switch (other.kind) {
            case EXACT -> other.scope != null && this.covers(other.scope);
            case SCOPE_TYPE -> this.kind == Kind.ALL || this.equals(other);
            case ALL -> this.kind == Kind.ALL;
        };
    }

    /// Returns whether a Statement counts in the access scope that owns it and nowhere else.
    public boolean isOnly(AccessScope owner) {
        return this.kind == Kind.EXACT && owner.equals(this.scope);
    }

    /// Returns a stable text for audits, such as {@code all}, {@code every:project} or {@code project:<id>}.
    @Override
    public String toString() {
        if (this.scope != null) {
            return this.scope.type().name().toLowerCase(Locale.ROOT) + ":" + this.scope.id();
        }
        return this.scopeType == null ? "all" : "every:" + this.scopeType.name().toLowerCase(Locale.ROOT);
    }

    /// Tells the ways to choose access scopes apart.
    public enum Kind {
        EXACT,
        SCOPE_TYPE,
        ALL,
    }
}
