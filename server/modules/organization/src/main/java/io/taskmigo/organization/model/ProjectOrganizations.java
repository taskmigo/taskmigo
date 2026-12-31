package io.taskmigo.organization.model;

import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/// The Organizations that take part in one Project, each once. Taking part gives no access.
public record ProjectOrganizations(Map<UUID, ProjectRole> roles) {
    public ProjectOrganizations {
        roles = Map.copyOf(roles);
    }

    public Optional<ProjectRole> role(UUID organizationId) {
        return Optional.ofNullable(this.roles.get(organizationId));
    }

    public Set<UUID> owners() {
        return this.roles
            .entrySet()
            .stream()
            .filter(entry -> entry.getValue() == ProjectRole.OWNER)
            .map(Map.Entry::getKey)
            .collect(Collectors.toUnmodifiableSet());
    }

    /// Tells whether an owner other than this Organization would be left to manage the Project.
    ///
    /// @param active whether an Organization is not archived
    public boolean keepsAnOwnerWithout(UUID organizationId, Predicate<UUID> active) {
        return this.owners()
            .stream()
            .anyMatch(owner -> !owner.equals(organizationId) && active.test(owner));
    }

    /// Tells whether the Project accepts changes: it is active and at least one of its owners is not archived. The
    /// Organization in the address of a request plays no part.
    ///
    /// @param active whether an Organization is not archived
    public boolean acceptsChanges(boolean projectActive, Predicate<UUID> active) {
        // Always in one order, because the caller may lock the owner that it asks about.
        return projectActive && new TreeSet<>(this.owners()).stream().anyMatch(active);
    }
}
