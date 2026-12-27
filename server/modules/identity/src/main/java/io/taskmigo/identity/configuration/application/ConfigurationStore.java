package io.taskmigo.identity.configuration.application;

import java.util.Optional;

/// Persists user-manageable application configuration values by stable key.
public interface ConfigurationStore {
    Optional<String> find(String key);

    /// Finds a value and keeps others from changing it until the transaction ends.
    Optional<String> findForUpdate(String key);

    void save(String key, String value);
}
