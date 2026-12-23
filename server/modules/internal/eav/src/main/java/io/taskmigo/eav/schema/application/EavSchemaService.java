package io.taskmigo.eav.schema.application;

import io.taskmigo.eav.schema.domain.EavEnumOption;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/// Manages generic versioned EAV schema definitions and immutable published revisions.
public interface EavSchemaService {
    @SuppressWarnings("NullableProblems")
    UUID createDefinition(String key, String name);

    @SuppressWarnings("NullableProblems")
    EavSchemaVersionInfo createDraft(UUID definitionId);

    @SuppressWarnings("NullableProblems")
    EavSchemaVersionInfo replaceDraftFields(UUID definitionId, UUID versionId, List<EavFieldSpec> fields);

    @SuppressWarnings("NullableProblems")
    EavSchemaVersionInfo publish(UUID definitionId, UUID versionId);

    @SuppressWarnings("NullableProblems")
    EavSchemaVersionInfo retire(UUID definitionId, UUID versionId);

    @SuppressWarnings("NullableProblems")
    Optional<EavSchemaVersionInfo> current(UUID definitionId);

    /// Loads current versions and their fields in bulk for the supplied definitions.
    @SuppressWarnings("NullableProblems")
    List<EavSchemaVersionInfo> currentVersions(Collection<UUID> definitionIds);

    @SuppressWarnings("NullableProblems")
    List<EavSchemaVersionInfo> listVersions(UUID definitionId);

    @SuppressWarnings("NullableProblems")
    EavSchemaVersionInfo version(UUID definitionId, UUID versionId);

    /// Loads the supplied versions and their fields in bulk; unknown IDs are rejected.
    @SuppressWarnings("NullableProblems")
    List<EavSchemaVersionInfo> versions(Collection<UUID> versionIds);

    /// Returns every ENUM option key ever published for the supplied fields, in any schema, with its latest labels.
    ///
    /// A published key permanently identifies its option, even after later revisions stop allowing it.
    @SuppressWarnings("NullableProblems")
    Map<UUID, List<EavEnumOption>> publishedOptions(Collection<UUID> fieldIds);
}
