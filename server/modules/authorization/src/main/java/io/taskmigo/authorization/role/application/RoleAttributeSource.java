package io.taskmigo.authorization.role.application;

import io.taskmigo.authorization.object.ObjectAttributeSource;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Reads the attributes of a Role that Object Statements can compare.
public class RoleAttributeSource implements ObjectAttributeSource {

    private final RoleQueryRepository roles;

    public RoleAttributeSource(RoleQueryRepository roles) {
        this.roles = roles;
    }

    @Override
    public boolean owns(QuerySchemaView schema) {
        return schema.operation().startsWith("access-control.roles.");
    }

    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    @Override
    public Optional<Map<String, Object>> read(UUID id, QueryFieldContext context) {
        return this.roles.findByIds(List.of(id)).stream().findFirst().map(RoleAttributeSource::attributes);
    }

    private static Map<String, Object> attributes(RoleInfo role) {
        Map<String, Object> attributes = new HashMap<>(
            Map.of("id", role.id(), "code", role.code(), "displayName", role.displayName(), "managed", role.managed())
        );
        if (role.description() != null) {
            attributes.put("description", role.description());
        }
        return attributes;
    }
}
