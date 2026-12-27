package io.taskmigo.audit.persistence;

import io.taskmigo.audit.application.AuditLogStore;
import io.taskmigo.audit.event.AuditEvent;
import io.taskmigo.audit.model.AuditActor;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditLog;
import io.taskmigo.foundation.OffsetPage;
import java.util.Arrays;
import java.util.Set;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

/// Persists immutable audit records and their field-level changes through JPA.
@Repository
@ConditionalOnProperty(prefix = "taskmigo.audit", name = "enabled", havingValue = "true")
public class JpaAuditLogStore implements AuditLogStore {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String UNKNOWN_USER = "Unknown user";
    private static final Set<String> USER_PII_FIELDS = Set.of("username", "firstName", "lastName", "emails");

    private final JpaAuditLogRepository logs;

    JpaAuditLogStore(JpaAuditLogRepository logs) {
        this.logs = logs;
    }

    @Override
    public void append(AuditEvent event) {
        this.logs.saveAndFlush(
            new AuditLogEntity(
                event.id(),
                event.entityType(),
                event.entityId(),
                event.actor(),
                event.occurredAt(),
                this.writeChanges(event.changes().toArray(AuditChange[]::new)),
                event.operation(),
                event.executor(),
                event.causation()
            )
        );
    }

    @Override
    public OffsetPage<AuditLog> list(String entityType, int page, int pageSize) {
        var order = Sort.by(Sort.Order.desc("occurredAt"), Sort.Order.desc("id"));
        var result = this.logs.findAllByEntityType(entityType, PageRequest.of(page - 1, pageSize, order));
        return new OffsetPage<>(
            result.map(this::toModel).getContent(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    @Override
    public OffsetPage<AuditLog> listForEntity(String entityType, String entityId, int page, int pageSize) {
        var order = Sort.by(Sort.Order.desc("occurredAt"), Sort.Order.desc("id"));
        var result = this.logs.findAllByEntityTypeAndEntityId(
            entityType,
            entityId,
            PageRequest.of(page - 1, pageSize, order)
        );
        return new OffsetPage<>(
            result.map(this::toModel).getContent(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    private AuditLog toModel(AuditLogEntity entity) {
        return new AuditLog(
            entity.id,
            entity.entityType,
            entity.entityId,
            new AuditActor(entity.actorId, entity.actorUsername, entity.actorType),
            entity.occurredAt,
            Arrays.asList(this.readChanges(entity.changesJson)),
            entity.operation,
            entity.executor,
            entity.causation
        );
    }

    @Override
    public void scrubUser(UUID userId) {
        var actorLogs = this.logs.findAllByActorIdAndActorType(userId, AuditActor.Type.USER);
        actorLogs.forEach(log -> log.actorUsername = UNKNOWN_USER);

        var userLogs = this.logs.findAllByEntityTypeAndEntityId("user", userId.toString());
        for (AuditLogEntity log : userLogs) {
            AuditChange[] changes = this.readChanges(log.changesJson);
            boolean changed = false;
            for (int index = 0; index < changes.length; index++) {
                AuditChange change = changes[index];
                if (USER_PII_FIELDS.contains(change.field()) && !change.sensitive()) {
                    changes[index] = AuditChange.sensitive(change.field());
                    changed = true;
                }
            }
            if (changed) {
                log.changesJson = this.writeChanges(changes);
            }
        }

        if (!actorLogs.isEmpty()) {
            this.logs.saveAll(actorLogs);
        }
        if (!userLogs.isEmpty()) {
            this.logs.saveAll(userLogs);
        }
        this.logs.flush();
    }

    @Override
    public void scrubFields(String entityType, String entityId, Set<String> fields) {
        for (AuditLogEntity log : this.logs.findAllByEntityTypeAndEntityId(entityType, entityId)) {
            AuditChange[] changes = this.readChanges(log.changesJson);
            for (int index = 0; index < changes.length; index++) {
                if (fields.contains(changes[index].field())) {
                    changes[index] = AuditChange.sensitive(changes[index].field());
                }
            }
            log.changesJson = this.writeChanges(changes);
            this.logs.save(log);
        }
        this.logs.flush();
    }

    private String writeChanges(AuditChange[] changes) {
        try {
            return JSON.writeValueAsString(changes);
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to serialize audit changes", exception);
        }
    }

    private AuditChange[] readChanges(String changesJson) {
        try {
            return JSON.readValue(changesJson, AuditChange[].class);
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to deserialize audit changes", exception);
        }
    }
}
