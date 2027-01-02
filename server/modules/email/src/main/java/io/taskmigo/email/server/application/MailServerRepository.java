package io.taskmigo.email.server.application;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.email.server.application.api.MailServerObject;
import io.taskmigo.email.server.domain.StoredMailServer;
import io.taskmigo.query.QuerySchemaView;

/// Stores the one configuration of the Instance.
public interface MailServerRepository {
    StoredMailServer find();

    /// Reads the configuration under a lock that lasts until the transaction ends.
    StoredMailServer findForUpdate();

    void save(StoredMailServer configuration);

    /// The fields that Object Statements may name about the configuration.
    QuerySchemaView querySchema();

    /// Whether Object Authorization lets the caller act on the configuration.
    boolean isAllowed(ObjectAuthorizationPredicate<MailServerObject> authorization);
}
