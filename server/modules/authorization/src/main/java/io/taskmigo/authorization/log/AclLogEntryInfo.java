package io.taskmigo.authorization.log;

import io.taskmigo.authorization.statement.Scope;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// One request of the ACL log.
///
/// @param id the Request ID
/// @param actorUsername null once personal data was erased, like {@code actorName}
/// @param decidedIn the scope whose Statements decided
public record AclLogEntryInfo(
    UUID id,
    Instant occurredAt,
    UUID actorId,
    @Nullable String actorUsername,
    @Nullable String actorName,
    String method,
    String path,
    int status,
    boolean allowed,
    Scope decidedIn
) {}
