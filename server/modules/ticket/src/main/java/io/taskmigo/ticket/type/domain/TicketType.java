package io.taskmigo.ticket.type.domain;

import io.taskmigo.organization.model.OwnershipContext;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Represents a stable Ticket Type identity that owns one generic schema definition.
public record TicketType(
    UUID id,
    OwnershipContext owner,
    String key,
    String name,
    TicketTypeStatus status,
    OklchColor color,
    TicketTypeIcon icon,
    UUID schemaDefinitionId,
    Instant createdAt,
    Instant updatedAt
) {
    public TicketType {
        Objects.requireNonNull(id);
        Objects.requireNonNull(owner);
        key = requireNonBlank(key, "Ticket Type key");
        name = requireNonBlank(name, "Ticket Type name");
        Objects.requireNonNull(status);
        Objects.requireNonNull(color);
        Objects.requireNonNull(icon);
        Objects.requireNonNull(schemaDefinitionId);
        Objects.requireNonNull(createdAt);
        Objects.requireNonNull(updatedAt);
    }

    /// Creates a Ticket Type that is immediately eligible for new Ticket creation.
    public static TicketType active(
        UUID id,
        OwnershipContext owner,
        String key,
        String name,
        UUID schemaDefinitionId,
        Instant now
    ) {
        return active(id, owner, key, name, schemaDefinitionId, now, OklchColor.NEUTRAL, null);
    }

    /// Creates an eligible Type with a nonnull color and the supplied or default icon.
    public static TicketType active(
        UUID id,
        OwnershipContext owner,
        String key,
        String name,
        UUID schemaDefinitionId,
        Instant now,
        OklchColor color,
        @Nullable TicketTypeIcon icon
    ) {
        return new TicketType(
            id,
            owner,
            key,
            name,
            TicketTypeStatus.ACTIVE,
            color,
            Objects.requireNonNullElse(icon, TicketTypeIcon.TICKET),
            schemaDefinitionId,
            now,
            now
        );
    }

    /// Returns a metadata-only revision while preserving stable key and schema ownership.
    public TicketType update(String name, TicketTypeStatus status, Instant now) {
        return this.update(name, status, now, this.color, null);
    }

    /// Applies resolved appearance independently of name and status.
    public TicketType update(
        String name,
        TicketTypeStatus status,
        Instant now,
        OklchColor color,
        @Nullable TicketTypeIcon icon
    ) {
        return new TicketType(
            this.id,
            this.owner,
            this.key,
            name,
            status,
            color,
            Objects.requireNonNullElse(icon, this.icon),
            this.schemaDefinitionId,
            this.createdAt,
            now
        );
    }

    /// Reports whether this Type accepts new Tickets without affecting existing Tickets.
    public boolean isCreationEligible() {
        return this.status == TicketTypeStatus.ACTIVE;
    }

    private static String requireNonBlank(String value, String label) {
        Objects.requireNonNull(value);
        if (value.isBlank()) {
            throw new IllegalArgumentException(label + " must not be blank");
        }
        return value;
    }
}
