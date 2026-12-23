package io.taskmigo.eav.schema.application;

import io.taskmigo.eav.schema.domain.EavEnumOption;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Persists generic EAV schema definitions and version projections for the application service.
public interface EavSchemaRepository {
    @SuppressWarnings("NullableProblems")
    void createDefinition(UUID id, String key, String name);

    @SuppressWarnings("NullableProblems")
    boolean definitionExists(UUID definitionId);

    /// Acquires the repository's write lock for one schema definition.
    @SuppressWarnings("NullableProblems")
    void lockDefinition(UUID definitionId);

    @SuppressWarnings("NullableProblems")
    long nextVersion(UUID definitionId);

    @SuppressWarnings("NullableProblems")
    void insertVersion(EavSchemaVersionInfo version);

    @SuppressWarnings("NullableProblems")
    void updateVersion(EavSchemaVersionInfo version);

    @SuppressWarnings("NullableProblems")
    Optional<EavSchemaVersionInfo> findVersion(UUID definitionId, UUID versionId);

    @SuppressWarnings("NullableProblems")
    List<EavSchemaVersionInfo> findVersions(UUID definitionId);

    /// Loads the known versions among the supplied IDs, with their fields, in bulk.
    @SuppressWarnings("NullableProblems")
    List<EavSchemaVersionInfo> findVersionsByIds(Collection<UUID> versionIds);

    @SuppressWarnings("NullableProblems")
    Optional<EavSchemaVersionInfo> current(UUID definitionId);

    /// Loads current versions and their fields in bulk for the supplied definitions.
    @SuppressWarnings("NullableProblems")
    List<EavSchemaVersionInfo> currentVersions(Collection<UUID> definitionIds);

    @SuppressWarnings("NullableProblems")
    Optional<EavFieldSpec> publishedField(UUID definitionId, UUID fieldId);

    /// Loads the ENUM options of every published revision that contains one of the supplied fields, oldest first.
    @SuppressWarnings("NullableProblems")
    Map<UUID, List<EavEnumOption>> publishedOptions(Collection<UUID> fieldIds);

    @SuppressWarnings("NullableProblems")
    void setCurrentVersion(UUID definitionId, @Nullable UUID versionId);
}
