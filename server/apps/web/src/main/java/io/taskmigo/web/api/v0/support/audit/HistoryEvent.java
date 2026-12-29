package io.taskmigo.web.api.v0.support.audit;

import io.taskmigo.audit.model.AuditActor;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditLog;
import io.taskmigo.audit.model.AuditOperation;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// One audited change as the history of a single object shows it.
public record HistoryEvent(
    UUID id,
    AuditOperation operation,
    HistoryActor actor,
    Instant occurredAt,
    List<HistoryChange> changes
) {
    public static HistoryEvent from(AuditLog log) {
        return new HistoryEvent(
            log.id(),
            log.operation(),
            HistoryActor.from(log.actor()),
            log.occurredAt(),
            log.changes().stream().map(HistoryChange::from).toList()
        );
    }

    public record HistoryActor(UUID id, String username, AuditActor.Type type) {
        static HistoryActor from(AuditActor actor) {
            return new HistoryActor(actor.id(), actor.username(), actor.type());
        }
    }

    public record HistoryChange(String field, @Nullable Object before, @Nullable Object after, boolean sensitive) {
        static HistoryChange from(AuditChange change) {
            return new HistoryChange(change.field(), change.before(), change.after(), change.sensitive());
        }
    }
}
