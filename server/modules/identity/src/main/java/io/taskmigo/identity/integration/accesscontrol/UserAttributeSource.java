package io.taskmigo.identity.integration.accesscontrol;

import io.taskmigo.authorization.object.ObjectAttributeSource;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.UserQueryRepository;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Reads the attributes of a User that Object Statements can compare.
@Service
public class UserAttributeSource implements ObjectAttributeSource {

    private final UserQueryRepository users;

    public UserAttributeSource(UserQueryRepository users) {
        this.users = users;
    }

    @Override
    public boolean owns(QuerySchemaView schema) {
        return schema.operation().startsWith("identity.users.");
    }

    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    @Override
    public Optional<Map<String, Object>> read(UUID id, QueryFieldContext context) {
        return this.users.find(id).map(UserAttributeSource::attributes);
    }

    private static Map<String, Object> attributes(UserInfo user) {
        Map<String, Object> attributes = new HashMap<>(
            Map.of(
                "id",
                user.id(),
                "username",
                user.username(),
                "firstName",
                user.firstName(),
                "lastName",
                user.lastName(),
                "status",
                user.status()
            )
        );
        if (user.retainedAt() != null) {
            attributes.put("retainedAt", user.retainedAt());
        }
        if (user.managingOrganizationId() != null) {
            attributes.put("managingOrganizationId", user.managingOrganizationId());
        }
        return attributes;
    }
}
