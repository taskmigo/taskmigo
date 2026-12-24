package io.taskmigo.authorization.log.persistence;

import org.springframework.stereotype.Component;

/// Defines the JPA query surface for reading ACL log entries.
@Component
final class ReadAclLogsQuerySchema extends AclLogEntryQuerySchema {

    @Override
    protected String operationId() {
        return "access-control.acl-logs.read";
    }
}
