package io.taskmigo.authorization.log;

import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Names the objects that Object Statements decided about in one request.
///
/// @param id the one object that the request addresses, or null when it reaches a collection
/// @param before the attributes read before the request changed the object, or null when they were not read yet
public record RecordedObject(
    QuerySchemaView schema,
    QueryFieldContext context,
    @Nullable UUID id,
    @Nullable Before before
) {
    /// The object as it was before the request, with null attributes when it did not exist.
    public record Before(@Nullable Map<String, Object> attributes) {}
}
