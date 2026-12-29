package io.taskmigo.authorization.statement.persistence;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.authorization.statement.domain.Statement;
import io.taskmigo.authorization.statement.domain.StatementTarget;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "statements")
@SuppressWarnings("NotNullFieldNotInitialized")
public class StatementEntity {

    @Id
    UUID id;

    @Column(name = "access_scope_id", nullable = false, updatable = false)
    UUID accessScopeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "access_scope_type", nullable = false, updatable = false, length = 16)
    AccessScope.Type accessScopeType;

    @Column(nullable = false)
    String code;

    @Column(length = 1000)
    @Nullable
    String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    Effect effect;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    Scope scope;

    @Column(length = 16)
    @Nullable
    String method;

    @Column(length = 2000)
    @Nullable
    String path;

    @Column(name = "ui_resource")
    @Nullable
    String uiResource;

    @Column(nullable = false, columnDefinition = "text")
    String policy;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    Applicability.Kind applicability;

    @Column(name = "applicable_scope_id")
    @Nullable
    UUID applicableScopeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "applicable_scope_type", length = 16)
    AccessScope.@Nullable Type applicableScopeType;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    @Nullable
    Instant createdAt;

    @Column(name = "updated_at", nullable = false, insertable = false, updatable = false)
    @Nullable
    Instant updatedAt;

    protected StatementEntity() {}

    private StatementEntity(Statement statement) {
        this.id = statement.id();
        this.accessScopeId = statement.accessScope().id();
        this.accessScopeType = statement.accessScope().type();
        this.code = statement.code().value();
        this.update(statement);
    }

    static StatementEntity from(Statement statement) {
        return new StatementEntity(statement);
    }

    Statement toDomain() {
        return Statement.restore(
            this.id,
            this.accessScope(),
            new StatementDefinition(
                this.code,
                this.description,
                this.effect,
                this.scope,
                this.method,
                this.path,
                this.policy,
                this.applicability(),
                this.uiResource
            )
        );
    }

    final void update(Statement statement) {
        this.description = statement.description();
        this.effect = statement.effect();
        this.scope = statement.scope();
        switch (statement.target()) {
            case StatementTarget.Api api -> {
                this.method = api.method();
                this.path = api.path();
                this.uiResource = null;
            }
            case StatementTarget.Ui ui -> {
                this.method = null;
                this.path = null;
                this.uiResource = ui.resource();
            }
        }
        this.policy = statement.policy().source();
        Applicability requested = statement.applicability();
        AccessScope only = requested.scope();
        this.applicability = requested.kind();
        this.applicableScopeId = only == null ? null : only.id();
        this.applicableScopeType = only == null ? requested.scopeType() : only.type();
    }

    private TargetInfo target() {
        return this.scope == Scope.UI
            ? TargetInfo.ofUi(Objects.requireNonNull(this.uiResource))
            : new TargetInfo(new ApiInfo(Objects.requireNonNull(this.method), Objects.requireNonNull(this.path)));
    }

    private AccessScope accessScope() {
        return new AccessScope(this.accessScopeType, this.accessScopeId);
    }

    private Applicability applicability() {
        return switch (this.applicability) {
            case EXACT -> Applicability.exact(
                new AccessScope(
                    Objects.requireNonNull(this.applicableScopeType),
                    Objects.requireNonNull(this.applicableScopeId)
                )
            );
            case SCOPE_TYPE -> Applicability.everyOf(Objects.requireNonNull(this.applicableScopeType));
            case ALL -> Applicability.ALL;
        };
    }

    /// Returns the projection consumed by runtime authorization and public Statement queries.
    public StatementInfo info() {
        return new StatementInfo(
            this.id,
            this.code,
            this.description,
            this.effect,
            this.scope,
            this.target(),
            this.policy,
            this.accessScope(),
            this.applicability()
        );
    }

    public UUID id() {
        return this.id;
    }

    public Instant createdAt() {
        return Objects.requireNonNull(this.createdAt, "persisted Statement created_at is not initialized");
    }

    public Instant updatedAt() {
        return Objects.requireNonNull(this.updatedAt, "persisted Statement updated_at is not initialized");
    }
}
