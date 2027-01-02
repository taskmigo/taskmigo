package io.taskmigo.email.server.persistence;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.querybinding.jpa.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.ObjectAuthorizationPredicateBinder;
import io.taskmigo.email.secret.EncryptedSecret;
import io.taskmigo.email.server.application.MailServerRepository;
import io.taskmigo.email.server.application.api.MailServerObject;
import io.taskmigo.email.server.domain.MailServer;
import io.taskmigo.email.server.domain.StoredMailServer;
import io.taskmigo.query.QuerySchemaView;
import java.util.Objects;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

@Repository
class JpaMailServerStore implements MailServerRepository {

    private final JpaMailServerRepository configurations;
    private final ObjectAuthorizationPredicateBinder<MailServerObject, MailServerEntity> authorization;
    private final MailServerQuerySchema schema;

    JpaMailServerStore(JpaMailServerRepository configurations, MailServerQuerySchema schema) {
        this.configurations = configurations;
        this.authorization = new JpaObjectAuthorizationPredicateBinder<>(MailServerObject.class, schema);
        this.schema = schema;
    }

    @Override
    public StoredMailServer find() {
        return stored(
            this.configurations.findById(MailServerEntity.INSTANCE_ID).orElseThrow(JpaMailServerStore::missing)
        );
    }

    @Override
    public StoredMailServer findForUpdate() {
        return stored(
            this.configurations.findFirstById(MailServerEntity.INSTANCE_ID).orElseThrow(JpaMailServerStore::missing)
        );
    }

    @Override
    public void save(StoredMailServer configuration) {
        MailServerEntity entity = this.configurations
            .findById(MailServerEntity.INSTANCE_ID)
            .orElseThrow(JpaMailServerStore::missing);
        MailServer server = configuration.server();
        EncryptedSecret password = configuration.password();
        entity.version = configuration.version();
        entity.host = server == null ? null : server.host();
        entity.port = server == null ? null : server.port();
        entity.transport = server == null ? null : server.transport();
        entity.senderName = server == null ? null : server.senderName();
        entity.senderAddress = server == null ? null : server.senderAddress();
        entity.replyTo = server == null ? null : server.replyTo();
        entity.username = server == null ? null : server.username();
        entity.secretKeyId = password == null ? null : password.keyId();
        entity.secretNonce = password == null ? null : password.nonce();
        entity.secretCiphertext = password == null ? null : password.ciphertext();
        this.configurations.save(entity);
    }

    @Override
    public QuerySchemaView querySchema() {
        return this.schema;
    }

    @Override
    public boolean isAllowed(ObjectAuthorizationPredicate<MailServerObject> predicate) {
        Specification<MailServerEntity> instance = (root, query, builder) ->
            builder.equal(root.get(MailServerEntity_.id), MailServerEntity.INSTANCE_ID);
        return this.configurations.exists(instance.and(this.authorization.bind(predicate)));
    }

    private static StoredMailServer stored(MailServerEntity entity) {
        MailServer server =
            entity.host == null
                ? null
                : new MailServer(
                      entity.host,
                      Objects.requireNonNull(entity.port),
                      Objects.requireNonNull(entity.transport),
                      Objects.requireNonNull(entity.senderName),
                      Objects.requireNonNull(entity.senderAddress),
                      entity.replyTo,
                      entity.username
                  );
        EncryptedSecret password =
            entity.secretKeyId == null
                ? null
                : new EncryptedSecret(
                      entity.secretKeyId,
                      Objects.requireNonNull(entity.secretNonce),
                      Objects.requireNonNull(entity.secretCiphertext)
                  );
        return new StoredMailServer(entity.version, server, password);
    }

    private static IllegalStateException missing() {
        return new IllegalStateException("The email configuration row is missing");
    }
}
