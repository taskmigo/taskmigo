package io.taskmigo.organization.application.api;

import io.taskmigo.organization.model.OrganizationInfo;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Reads Organization identity without implying authorization to its owned resources.
public interface OrganizationService {
    Optional<OrganizationInfo> find(UUID id);

    Optional<OrganizationInfo> findByKey(String key);

    /// Returns all Organizations of the Instance, archived ones included, ordered by key.
    List<OrganizationInfo> list();

    /// Returns those Organizations that exist among these identities, in no particular order.
    List<OrganizationInfo> listAmong(Collection<UUID> ids);
}
