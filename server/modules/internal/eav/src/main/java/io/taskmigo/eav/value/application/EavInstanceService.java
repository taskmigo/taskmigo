package io.taskmigo.eav.value.application;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Creates and mutates typed EAV instances while keeping every instance pinned to its creation schema version.
public interface EavInstanceService {
    @SuppressWarnings("NullableProblems")
    EavInstanceView create(UUID definitionId, UUID versionId, Map<String, ? extends @Nullable Object> values);

    @SuppressWarnings("NullableProblems")
    EavInstanceView get(UUID instanceId);

    /// Loads instances keyed by ID with a constant number of statements; unknown IDs are rejected.
    @SuppressWarnings("NullableProblems")
    Map<UUID, EavInstanceView> getAll(Collection<UUID> instanceIds);

    @SuppressWarnings("NullableProblems")
    EavInstancePatchResult patch(UUID instanceId, Map<String, ? extends @Nullable Object> changes);
}
