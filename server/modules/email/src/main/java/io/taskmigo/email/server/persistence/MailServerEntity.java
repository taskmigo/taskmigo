package io.taskmigo.email.server.persistence;

import io.taskmigo.email.EmailTransport;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "email_server_configuration")
@SuppressWarnings("NotNullFieldNotInitialized")
class MailServerEntity {

    static final String INSTANCE_ID = "instance";

    @Id
    @Column(length = 20)
    String id;

    @Column(nullable = false)
    long version;

    @Nullable
    @Column(length = 253)
    String host;

    @Nullable
    Integer port;

    @Nullable
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    EmailTransport transport;

    @Nullable
    @Column(name = "sender_name", length = 100)
    String senderName;

    @Nullable
    @Column(name = "sender_address", length = 254)
    String senderAddress;

    @Nullable
    @Column(name = "reply_to", length = 254)
    String replyTo;

    @Nullable
    @Column
    String username;

    @Nullable
    @Column(name = "secret_key_id", length = 64)
    String secretKeyId;

    @Column(name = "secret_nonce")
    byte @Nullable [] secretNonce;

    @Column(name = "secret_ciphertext")
    byte @Nullable [] secretCiphertext;

    protected MailServerEntity() {}
}
