package io.taskmigo.ticket.persistence;

import io.taskmigo.eav.schema.domain.LocalizedLabel;
import io.taskmigo.ticket.field.application.TicketFieldRegistry;
import io.taskmigo.ticket.field.application.api.TicketFieldStatus;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "ticket_field_registry")
@SuppressWarnings("NotNullFieldNotInitialized")
class TicketFieldIdentityEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "field_key", nullable = false, updatable = false, length = 200)
    private String key;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, String> labels;

    @Enumerated(EnumType.STRING)
    @Column(name = "data_type", nullable = false, updatable = false, length = 16)
    private TicketFieldType dataType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private TicketFieldStatus status;

    protected TicketFieldIdentityEntity() {}

    TicketFieldIdentityEntity(TicketFieldRegistry.Entry entry) {
        this.id = entry.id();
        this.organizationId = entry.organizationId();
        this.key = entry.key();
        this.labels = new LinkedHashMap<>(entry.labels().values());
        this.dataType = entry.dataType();
        this.status = entry.status();
    }

    void update(TicketFieldRegistry.Entry entry) {
        if (
            !this.id.equals(entry.id()) ||
            !this.organizationId.equals(entry.organizationId()) ||
            !this.key.equals(entry.key()) ||
            this.dataType != entry.dataType()
        ) {
            throw new IllegalArgumentException("Ticket field identity, owner and data type cannot change");
        }
        this.labels = new LinkedHashMap<>(entry.labels().values());
        this.status = entry.status();
    }

    TicketFieldRegistry.Entry toEntry() {
        return new TicketFieldRegistry.Entry(
            this.id,
            this.organizationId,
            this.key,
            new LocalizedLabel(this.labels),
            this.dataType,
            this.status
        );
    }
}
