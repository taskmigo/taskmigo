package io.taskmigo.email.testsend.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "email_last_test")
@SuppressWarnings("NotNullFieldNotInitialized")
class LastTestEntity {

    static final String INSTANCE_ID = "instance";

    @Id
    @Column(length = 20)
    String id;

    @Nullable
    @Column(name = "delivery_id")
    UUID deliveryId;

    protected LastTestEntity() {}
}
