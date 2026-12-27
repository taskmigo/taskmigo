package io.taskmigo.authorization.log.persistence;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.log.AclLogEntryInfo;
import io.taskmigo.authorization.log.ObjectState;
import io.taskmigo.authorization.log.application.AclLogEntry;
import io.taskmigo.authorization.statement.Scope;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Persistable;

/// Keeps one recorded request.
@Entity
@Table(name = "acl_log_entries")
class AclLogEntryEntity implements Persistable<UUID> {

    @Id
    @Column(name = "request_id", nullable = false)
    UUID id;

    @Column(name = "occurred_at", nullable = false)
    Instant occurredAt;

    @Column(name = "actor_id", nullable = false)
    UUID actorId;

    @Column(name = "actor_username", length = 100)
    @Nullable
    String actorUsername;

    @Column(name = "actor_name", length = 201)
    @Nullable
    String actorName;

    @Column(name = "access_id", nullable = false)
    UUID accessId;

    @Column(name = "access_scope_id", nullable = false)
    UUID accessScopeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "access_scope_type", nullable = false, length = 16)
    AccessScope.Type accessScopeType;

    @Column(name = "method", nullable = false, length = 16)
    String method;

    @Column(name = "path", nullable = false, columnDefinition = "text")
    String path;

    @Column(name = "response_status", nullable = false)
    int status;

    @Column(name = "allowed", nullable = false)
    boolean allowed;

    @Enumerated(EnumType.STRING)
    @Column(name = "decided_in", nullable = false, length = 16)
    Scope decidedIn;

    @Enumerated(EnumType.STRING)
    @Column(name = "object_state", nullable = false, length = 16)
    ObjectState objectState;

    @Column(name = "object_id")
    @Nullable
    UUID objectId;

    @Column(name = "object_values_json", columnDefinition = "text")
    @Nullable
    String objectValuesJson;

    @Column(name = "evaluations_json", nullable = false, columnDefinition = "text")
    String evaluationsJson;

    @Column(name = "url", nullable = false, columnDefinition = "text")
    String url;

    @Column(name = "request_headers_json", nullable = false, columnDefinition = "text")
    String requestHeadersJson;

    @Column(name = "cookies", columnDefinition = "text")
    @Nullable
    String cookies;

    @Column(name = "request_body_json", columnDefinition = "text")
    @Nullable
    String requestBodyJson;

    @Column(name = "response_headers_json", nullable = false, columnDefinition = "text")
    String responseHeadersJson;

    /// An assigned identifier alone would make Spring Data look for the row before inserting it.
    @Transient
    private boolean created;

    protected AclLogEntryEntity() {
        this.id = new UUID(0, 0);
        this.occurredAt = Instant.EPOCH;
        this.actorId = new UUID(0, 0);
        this.accessId = new UUID(0, 0);
        this.accessScopeId = AccessScope.INSTANCE.id();
        this.accessScopeType = AccessScope.Type.INSTANCE;
        this.method = "";
        this.path = "";
        this.status = 0;
        this.allowed = false;
        this.decidedIn = Scope.REQUEST;
        this.objectState = ObjectState.NONE;
        this.evaluationsJson = "";
        this.url = "";
        this.requestHeadersJson = "";
        this.responseHeadersJson = "";
    }

    AclLogEntryEntity(AclLogEntry entry, UUID accessId, AclLogJson json) {
        AclLogEntry.Exchange exchange = entry.exchange();
        this.id = entry.requestId();
        this.occurredAt = entry.occurredAt();
        this.actorId = entry.actor().id();
        this.actorUsername = entry.actor().username();
        this.actorName = entry.actor().name();
        this.accessId = accessId;
        this.accessScopeId = entry.accessScope().id();
        this.accessScopeType = entry.accessScope().type();
        this.method = entry.method();
        this.path = entry.path();
        this.status = entry.status();
        this.allowed = entry.allowed();
        this.decidedIn = entry.decidedIn();
        this.objectState = entry.objectState();
        this.objectId = entry.objectId();
        this.objectValuesJson = entry.objectValues().isEmpty() ? null : json.write(entry.objectValues());
        this.evaluationsJson = json.evaluations(entry.evaluations());
        this.url = exchange.url();
        this.requestHeadersJson = json.write(exchange.requestHeaders());
        this.cookies = exchange.cookies();
        this.requestBodyJson = exchange.body() == null ? null : json.write(exchange.body());
        this.responseHeadersJson = json.write(exchange.responseHeaders());
        this.created = true;
    }

    AclLogEntryInfo info() {
        return new AclLogEntryInfo(
            this.id,
            this.occurredAt,
            this.actorId,
            this.actorUsername,
            this.actorName,
            new AccessScope(this.accessScopeType, this.accessScopeId),
            this.method,
            this.path,
            this.status,
            this.allowed,
            this.decidedIn
        );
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
