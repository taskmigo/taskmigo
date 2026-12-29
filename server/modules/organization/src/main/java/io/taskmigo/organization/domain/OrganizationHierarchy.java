package io.taskmigo.organization.domain;

import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/// Decides which places Organizations may take and when they may be archived or restored.
///
/// It needs all Organizations of the Instance, read under the lock that every change of the hierarchy takes.
public final class OrganizationHierarchy {

    /// A root is level one.
    public static final int MAX_LEVELS = 5;

    private final Map<UUID, Organization> organizations = new HashMap<>();

    public OrganizationHierarchy(Collection<Organization> organizations) {
        organizations.forEach(organization -> this.organizations.put(organization.id(), organization));
    }

    public Optional<Organization> find(UUID id) {
        return Optional.ofNullable(this.organizations.get(id));
    }

    /// Checks the place of an Organization that does not exist yet.
    public void requirePlaceForNew(@Nullable UUID parentId) {
        if (parentId != null) {
            this.requireActiveParent(parentId);
            requireLevels(this.level(parentId) + 1);
        }
    }

    /// Moves an Organization with everything below it, or makes it a root when there is no parent.
    public Organization move(Organization organization, @Nullable UUID parentId) {
        Organization moved = organization.moveBelow(parentId);
        if (parentId != null) {
            this.requireActiveParent(parentId);
            if (this.isBelow(parentId, organization.id())) {
                throw OrganizationRuleViolation.cycle();
            }
            requireLevels(this.level(parentId) + this.height(organization.id()));
        }
        return moved;
    }

    public Organization archive(Organization organization, Instant archivedAt) {
        if (this.children(organization.id()).anyMatch(Organization::active)) {
            throw OrganizationRuleViolation.activeChild();
        }
        return organization.archive(archivedAt);
    }

    public Organization restore(Organization organization) {
        UUID parentId = organization.parentId();
        if (parentId != null) {
            this.requireActiveParent(parentId);
        }
        return organization.restore();
    }

    private void requireActiveParent(UUID parentId) {
        Organization parent = this.organizations.get(parentId);
        if (parent == null) {
            throw OrganizationRuleViolation.unknownParent();
        }
        if (!parent.active()) {
            throw OrganizationRuleViolation.archivedParent();
        }
    }

    private boolean isBelow(UUID id, UUID ancestorId) {
        UUID current = id;
        while (current != null) {
            if (current.equals(ancestorId)) {
                return true;
            }
            current = this.parentOf(current);
        }
        return false;
    }

    private int level(UUID id) {
        int level = 0;
        UUID current = id;
        while (current != null) {
            level++;
            current = this.parentOf(current);
        }
        return level;
    }

    /// Counts the levels that an Organization and everything below it take, archived ones included.
    private int height(UUID id) {
        return (
            1 +
            this.children(id)
                .mapToInt(child -> this.height(child.id()))
                .max()
                .orElse(0)
        );
    }

    private Stream<Organization> children(UUID id) {
        return this.organizations
            .values()
            .stream()
            .filter(candidate -> id.equals(candidate.parentId()));
    }

    private @Nullable UUID parentOf(UUID id) {
        Organization organization = this.organizations.get(id);
        return organization == null ? null : organization.parentId();
    }

    private static void requireLevels(int levels) {
        if (levels > MAX_LEVELS) {
            throw OrganizationRuleViolation.tooDeep(MAX_LEVELS);
        }
    }
}
