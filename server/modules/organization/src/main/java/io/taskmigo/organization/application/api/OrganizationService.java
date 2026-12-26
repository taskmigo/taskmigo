package io.taskmigo.organization.application.api;

import io.taskmigo.organization.model.OrganizationInfo;
import java.util.Optional;
import java.util.UUID;

/// Reads Organization identity without implying authorization to its owned resources.
public interface OrganizationService {
    Optional<OrganizationInfo> find(UUID id);

    Optional<OrganizationInfo> findByKey(String key);
}
