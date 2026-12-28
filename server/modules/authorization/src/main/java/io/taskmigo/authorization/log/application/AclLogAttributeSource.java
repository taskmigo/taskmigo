package io.taskmigo.authorization.log.application;

import io.taskmigo.authorization.log.AclLogEntryInfo;
import io.taskmigo.authorization.object.ObjectAttributeSource;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Reads the attributes of an entry, because reading the ACL log is itself recorded.
public class AclLogAttributeSource implements ObjectAttributeSource {

    private final AclLogQueryRepository log;

    public AclLogAttributeSource(AclLogQueryRepository log) {
        this.log = log;
    }

    @Override
    public boolean owns(QuerySchemaView schema) {
        return schema.operation().startsWith("access-control.acl-logs.");
    }

    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    @Override
    public Optional<Map<String, Object>> read(UUID id, QueryFieldContext context) {
        return this.log.find(id).map(AclLogAttributeSource::attributes);
    }

    private static Map<String, Object> attributes(AclLogEntryInfo entry) {
        Map<String, Object> attributes = new HashMap<>(
            Map.of(
                "id",
                entry.id(),
                "occurredAt",
                entry.occurredAt(),
                "actorId",
                entry.actorId(),
                "method",
                entry.method(),
                "path",
                entry.path(),
                "status",
                entry.status(),
                "allowed",
                entry.allowed()
            )
        );
        if (entry.actorUsername() != null) {
            attributes.put("actorUsername", entry.actorUsername());
        }
        if (entry.actorName() != null) {
            attributes.put("actorName", entry.actorName());
        }
        return attributes;
    }
}
