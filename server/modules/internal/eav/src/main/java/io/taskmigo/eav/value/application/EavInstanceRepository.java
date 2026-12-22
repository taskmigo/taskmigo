package io.taskmigo.eav.value.application;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Persists EAV schema instances together with the values pinned to their historical schema version.
public interface EavInstanceRepository {
    @SuppressWarnings("NullableProblems")
    void create(EavInstanceState state);

    @SuppressWarnings("NullableProblems")
    Optional<EavInstanceState> find(UUID instanceId);

    /// Loads the known instances among the supplied IDs, with their values, in bulk.
    @SuppressWarnings("NullableProblems")
    List<EavInstanceState> findAll(Collection<UUID> instanceIds);

    @SuppressWarnings("NullableProblems")
    void update(EavInstanceState state);
}
