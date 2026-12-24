package io.taskmigo.authorization.log.application.api;

import io.taskmigo.authorization.log.RecordedObject;
import io.taskmigo.authorization.log.RecordedRequest;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Records why requests were allowed or refused.
///
/// Recording never fails a request and never waits for the database. An entry can be lost when too many are waiting or
/// when the process ends abruptly.
public interface AclLogRecorder {
    /// Describes the objects of a request.
    ///
    /// @param id the one object that the request addresses, or null for a collection
    /// @param changes whether the request may change the object; its attributes are then read now, because a later read
    ///     would explain the decision with the new values
    RecordedObject object(QuerySchemaView schema, QueryFieldContext context, @Nullable UUID id, boolean changes);

    /// Hands over a finished request, which is explained and written shortly afterwards.
    void record(RecordedRequest request);
}
