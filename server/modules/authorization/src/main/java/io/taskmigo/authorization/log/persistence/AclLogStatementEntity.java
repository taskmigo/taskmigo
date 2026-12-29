package io.taskmigo.authorization.log.persistence;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Persistable;

/// Keeps the content of a Statement as a recorded request used it, once for each version.
@Entity
@Table(name = "acl_log_statements")
class AclLogStatementEntity implements Persistable<UUID> {

    @Id
    @Column(name = "id", nullable = false)
    UUID id;

    @Column(name = "statement_id", nullable = false)
    UUID statementId;

    @Column(name = "code", nullable = false)
    String code;

    @Column(name = "description", length = 1000)
    @Nullable
    String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "effect", nullable = false, length = 16)
    Effect effect;

    @Enumerated(EnumType.STRING)
    @Column(name = "scope", nullable = false, length = 16)
    Scope scope;

    @Column(name = "method", nullable = false, length = 16)
    String method;

    @Column(name = "path", nullable = false, length = 2000)
    String path;

    @Column(name = "policy", nullable = false, columnDefinition = "text")
    String policy;

    @Column(name = "access_scope_id", nullable = false)
    UUID accessScopeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "access_scope_type", nullable = false, length = 16)
    AccessScope.Type accessScopeType;

    @Enumerated(EnumType.STRING)
    @Column(name = "applicability", nullable = false, length = 16)
    Applicability.Kind applicability;

    @Column(name = "applicable_scope_id")
    @Nullable
    UUID applicableScopeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "applicable_scope_type", length = 16)
    AccessScope.@Nullable Type applicableScopeType;

    @Column(name = "last_used_at", nullable = false)
    Instant lastUsedAt;

    /// An assigned identifier alone would make Spring Data look for the row before inserting it.
    @Transient
    private boolean created;

    protected AclLogStatementEntity() {
        this.id = new UUID(0, 0);
        this.statementId = new UUID(0, 0);
        this.code = "";
        this.effect = Effect.DENY;
        this.scope = Scope.REQUEST;
        this.method = "";
        this.path = "";
        this.policy = "";
        this.accessScopeId = AccessScope.INSTANCE.id();
        this.accessScopeType = AccessScope.Type.INSTANCE;
        this.applicability = Applicability.Kind.ALL;
        this.lastUsedAt = Instant.EPOCH;
    }

    AclLogStatementEntity(UUID id, StatementInfo statement, Instant lastUsedAt) {
        this.id = id;
        this.statementId = statement.id();
        this.code = statement.code();
        this.description = statement.description();
        this.effect = statement.effect();
        this.scope = statement.scope();
        this.method = statement.target().requiredApi().method();
        this.path = statement.target().requiredApi().path();
        this.policy = statement.policy();
        this.accessScopeId = statement.accessScope().id();
        this.accessScopeType = statement.accessScope().type();
        AccessScope only = statement.applicability().scope();
        this.applicability = statement.applicability().kind();
        this.applicableScopeId = only == null ? null : only.id();
        this.applicableScopeType = only == null ? statement.applicability().scopeType() : only.type();
        this.lastUsedAt = lastUsedAt;
        this.created = true;
    }

    StatementInfo info() {
        return new StatementInfo(
            this.statementId,
            this.code,
            this.description,
            this.effect,
            this.scope,
            new TargetInfo(new ApiInfo(this.method, this.path)),
            this.policy,
            new AccessScope(this.accessScopeType, this.accessScopeId),
            this.applicability()
        );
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

    @Override
    public UUID getId() {
        return this.id;
    }

    @Override
    public boolean isNew() {
        return this.created;
    }
}
