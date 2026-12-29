package io.taskmigo.authorization.statement.domain;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Owns canonical Statement identity and structurally valid mutable policy state.
public final class Statement {

    private final UUID id;
    private final AccessScope accessScope;
    private final StatementCode code;

    @Nullable
    private String description;

    private Effect effect;
    private Scope scope;
    private StatementTarget target;
    private StatementPolicy policy;
    private Applicability applicability;

    private Statement(UUID id, AccessScope accessScope, StatementDefinition definition) {
        this.id = Objects.requireNonNull(id);
        this.accessScope = Objects.requireNonNull(accessScope);
        this.code = StatementCode.of(definition.code());
        this.description = definition.description();
        this.effect = required(definition.effect(), "effect");
        this.scope = required(definition.scope(), "scope");
        this.target = StatementTarget.of(this.scope, definition.method(), definition.path(), definition.resource());
        this.policy = StatementPolicy.of(definition.policy());
        this.applicability = this.requiredApplicability(definition);
    }

    /// Creates a new Statement of one access scope using structural invariants only.
    public static Statement create(UUID id, AccessScope accessScope, StatementDefinition definition) {
        return new Statement(id, accessScope, definition);
    }

    /// Reconstitutes canonical persisted Statement state without persistence revision metadata.
    public static Statement restore(UUID id, AccessScope accessScope, StatementDefinition definition) {
        return new Statement(id, accessScope, definition);
    }

    public UUID id() {
        return this.id;
    }

    /// Returns the access scope that owns this Statement for its whole life.
    public AccessScope accessScope() {
        return this.accessScope;
    }

    public StatementCode code() {
        return this.code;
    }

    public @Nullable String description() {
        return this.description;
    }

    public Effect effect() {
        return this.effect;
    }

    public Scope scope() {
        return this.scope;
    }

    public StatementTarget target() {
        return this.target;
    }

    public StatementPolicy policy() {
        return this.policy;
    }

    /// Returns the access scopes in which this Statement counts.
    public Applicability applicability() {
        return this.applicability;
    }

    /// Reconciles managed mutable state while preserving the stable Statement id, code and owner.
    public boolean reconcile(StatementDefinition definition) {
        Statement requested = new Statement(this.id, this.accessScope, definition);
        if (
            Objects.equals(this.description, requested.description) &&
            this.effect == requested.effect &&
            this.scope == requested.scope &&
            this.target.equals(requested.target) &&
            this.policy.equals(requested.policy) &&
            this.applicability.equals(requested.applicability)
        ) {
            return false;
        }

        this.description = requested.description;
        this.effect = requested.effect;
        this.scope = requested.scope;
        this.target = requested.target;
        this.policy = requested.policy;
        this.applicability = requested.applicability;
        return true;
    }

    private Applicability requiredApplicability(StatementDefinition definition) {
        Applicability requested = definition.applicability();
        if (requested == null) {
            return Applicability.exact(this.accessScope);
        }
        if (!this.accessScope.isInstance() && !requested.isOnly(this.accessScope)) {
            throw StatementRuleViolation.appliesElsewhere();
        }
        return requested;
    }

    private static <T> T required(@Nullable T value, String field) {
        if (value == null) {
            throw StatementRuleViolation.required(field);
        }
        return value;
    }
}
