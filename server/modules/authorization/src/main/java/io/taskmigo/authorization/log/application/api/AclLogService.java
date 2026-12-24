package io.taskmigo.authorization.log.application.api;

import io.taskmigo.authorization.log.AclLogDetail;
import io.taskmigo.authorization.log.AclLogEntryInfo;
import io.taskmigo.authorization.log.AclLogStatement;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import java.util.UUID;

/// Reads the ACL log.
public interface AclLogService {
    /// Lists requests, the newest first unless the query sorts them.
    OffsetPage<AclLogEntryInfo> list(
        int page,
        int perPage,
        ListQuerySpec<AclLogEntryInfo> query,
        ObjectAuthorizationPredicate<AclLogEntryInfo> authorization
    );

    /// @throws io.taskmigo.authorization.log.AclLogException when the reader cannot see such a request
    AclLogDetail read(UUID requestId, ObjectAuthorizationPredicate<AclLogEntryInfo> authorization);

    /// Lists the Statements that the actor held during a request. Those that decided come first unless the query sorts
    /// them.
    ///
    /// @param tookPart whether to list the Statements that took part or those that did not
    /// @throws io.taskmigo.authorization.log.AclLogException when the reader cannot see such a request
    OffsetPage<AclLogStatement> statements(
        UUID requestId,
        ObjectAuthorizationPredicate<AclLogEntryInfo> authorization,
        boolean tookPart,
        int page,
        int perPage,
        ListQuerySpec<AclLogStatement> query
    );
}
