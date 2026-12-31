package io.taskmigo.ticket.field.application;

import com.google.re2j.Pattern;
import io.taskmigo.eav.schema.domain.LocalizedLabel;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.field.application.api.TicketFieldException;
import io.taskmigo.ticket.field.application.api.TicketFieldStatus;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/// Stores the field definitions of each Organization and Project independently of template versions.
///
/// Every operation on a field names its owner, and a field of another one is reported as absent. Only the key reads
/// span owners.
public interface TicketFieldRegistry {
    @SuppressWarnings("NullableProblems")
    Optional<Entry> findByKey(UUID ownerId, String key);

    @SuppressWarnings("NullableProblems")
    Optional<Entry> findById(UUID ownerId, UUID id);

    @SuppressWarnings("NullableProblems")
    List<Entry> findAll(UUID ownerId);

    /// Returns the fields of each of the owners that has any.
    default Map<UUID, List<Entry>> findAllOfOwners(Collection<UUID> ownerIds) {
        return ownerIds
            .stream()
            .flatMap(ownerId -> this.findAll(ownerId).stream())
            .collect(Collectors.groupingBy(entry -> entry.owner().ownerId()));
    }

    /// Returns the distinct keys of the fields that Organizations own.
    Set<String> findOrganizationKeys();

    /// Returns the distinct keys of the fields that Projects own.
    Set<String> findProjectKeys();

    /// Locks an identity for template attachment or lifecycle mutation until transaction completion.
    @SuppressWarnings("NullableProblems")
    Optional<Entry> lockById(UUID ownerId, UUID id);

    /// Inserts a new identity; duplicate IDs and keys of one owner must be rejected.
    @SuppressWarnings("NullableProblems")
    void insert(Entry entry);

    @SuppressWarnings("NullableProblems")
    void update(Entry entry);

    /// The canonical key and data type shared by every template using this field.
    record Entry(
        UUID id,
        OwnershipContext owner,
        String key,
        LocalizedLabel labels,
        TicketFieldType dataType,
        TicketFieldStatus status
    ) {
        private static final Pattern KEY_PATTERN = Pattern.compile("[A-Za-z][A-Za-z0-9_]*");

        private static final Set<String> RESERVED_KEYS = Set.of(
            "id",
            "ticketTypeId",
            "templateVersionId",
            "schemaInstanceId",
            "title",
            "status",
            "createdBy",
            "createdAt",
            "updatedAt",
            "version",
            "customFields",
            "const",
            "if",
            "else",
            "return",
            "in",
            "true",
            "false",
            "null",
            "all",
            "any",
            "none",
            "len",
            "contains"
        );

        public Entry {
            Objects.requireNonNull(id);
            Objects.requireNonNull(owner);
            Objects.requireNonNull(key);
            Objects.requireNonNull(labels);
            Objects.requireNonNull(dataType);
            Objects.requireNonNull(status);
            if (key.length() > 200 || !KEY_PATTERN.matcher(key).matches() || RESERVED_KEYS.contains(key)) {
                throw new TicketFieldException(
                    DomainFailureType.INVALID_INPUT,
                    "Invalid or reserved Ticket field key: " + key
                );
            }
        }
    }
}
