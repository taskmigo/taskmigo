package io.taskmigo.authorization.object;

import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/// Reads the attributes that Object Statements can compare, for explaining a decision about one stored object.
///
/// It applies no authorization, so its result must never reach a caller who may not see the object.
public interface ObjectAttributeSource {
    /// Returns whether this source stores the objects of the operation.
    boolean owns(QuerySchemaView schema);

    /// Returns the attributes by logical path, without those that have no value, or nothing when there is no such object.
    ///
    /// @param context the runtime fields of the operation, which can limit the objects that it addresses
    Optional<Map<String, Object>> read(UUID id, QueryFieldContext context);
}
