package io.taskmigo.identity.integration.accesscontrol;

import io.taskmigo.authorization.object.ObjectAttributeSource;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.application.GroupQueryRepository;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Reads the attributes of a Group that Object Statements can compare.
@Service
public class GroupAttributeSource implements ObjectAttributeSource {

    private final GroupQueryRepository groups;

    public GroupAttributeSource(GroupQueryRepository groups) {
        this.groups = groups;
    }

    @Override
    public boolean owns(QuerySchemaView schema) {
        return schema.operation().startsWith("identity.groups.");
    }

    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    @Override
    public Optional<Map<String, Object>> read(UUID id, QueryFieldContext context) {
        return this.groups.findByIds(List.of(id)).stream().findFirst().map(GroupAttributeSource::attributes);
    }

    private static Map<String, Object> attributes(GroupInfo group) {
        Map<String, Object> attributes = new HashMap<>(
            Map.of(
                "id",
                group.id(),
                "code",
                group.code(),
                "displayName",
                group.displayName(),
                "managed",
                group.managed()
            )
        );
        if (group.description() != null) {
            attributes.put("description", group.description());
        }
        return attributes;
    }
}
