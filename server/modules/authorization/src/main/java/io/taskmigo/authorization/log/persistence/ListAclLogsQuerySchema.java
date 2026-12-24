package io.taskmigo.authorization.log.persistence;

import org.springframework.stereotype.Component;

/// Defines the JPA query surface for listing ACL log entries.
@Component
final class ListAclLogsQuerySchema extends AclLogEntryQuerySchema {

    @Override
    protected String operationId() {
        return "access-control.acl-logs.list";
    }
}
