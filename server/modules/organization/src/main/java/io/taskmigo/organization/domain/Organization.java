package io.taskmigo.organization.domain;

import io.taskmigo.foundation.GraphemeCount;
import io.taskmigo.foundation.HumanName;
import io.taskmigo.organization.model.DefaultOrganization;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Represents a business Organization, which is a root or has one parent, in one Taskmigo Instance.
public record Organization(
    UUID id,
    OrganizationKey key,
    String name,
    @Nullable UUID parentId,
    Instant createdAt,
    @Nullable Instant archivedAt
) {
    static final int MAX_NAME_LENGTH = 200;

    public Organization {
        Objects.requireNonNull(id);
        Objects.requireNonNull(key);
        Objects.requireNonNull(createdAt);
        name = requiredName(name, "Organization name");
        if (GraphemeCount.of(name) > MAX_NAME_LENGTH) {
            throw OrganizationRuleViolation.tooLongName("Organization name", MAX_NAME_LENGTH);
        }
        if (id.equals(parentId)) {
            throw OrganizationRuleViolation.cycle();
        }
        if (archivedAt != null && id.equals(DefaultOrganization.ID)) {
            throw OrganizationRuleViolation.defaultOrganization();
        }
    }

    /// Creates an active Organization below the supplied parent, or a root when there is none.
    public static Organization create(
        UUID id,
        OrganizationKey key,
        @Nullable String name,
        @Nullable UUID parentId,
        Instant createdAt
    ) {
        return new Organization(id, key, enteredName(name, "Organization name"), parentId, createdAt, null);
    }

    /// Returns whether the Organization and its work accept changes.
    public boolean active() {
        return this.archivedAt == null;
    }

    public Organization rename(@Nullable String name) {
        this.requireActive();
        return new Organization(
            this.id,
            this.key,
            enteredName(name, "Organization name"),
            this.parentId,
            this.createdAt,
            null
        );
    }

    /// Changes the place only; `OrganizationHierarchy` decides whether the place is allowed.
    Organization moveBelow(@Nullable UUID parentId) {
        this.requireActive();
        return new Organization(this.id, this.key, this.name, parentId, this.createdAt, null);
    }

    /// Server clocks differ slightly, so the archive time is never earlier than the creation.
    Organization archive(Instant now) {
        Instant archivedAt = now.isBefore(this.createdAt) ? this.createdAt : now;
        return new Organization(this.id, this.key, this.name, this.parentId, this.createdAt, archivedAt);
    }

    Organization restore() {
        return new Organization(this.id, this.key, this.name, this.parentId, this.createdAt, null);
    }

    private void requireActive() {
        if (!this.active()) {
            throw OrganizationRuleViolation.archived();
        }
    }

    /// Only a name that a person enters is normalized and checked, so that reading a stored Organization cannot fail
    /// on it.
    static String enteredName(@Nullable String name, String field) {
        if (name == null || HumanName.isBlank(name)) {
            throw OrganizationRuleViolation.invalidName(field);
        }
        if (HumanName.isTooLongToRead(name)) {
            throw OrganizationRuleViolation.tooLongName(field, MAX_NAME_LENGTH);
        }
        return HumanName.normalize(name).orElseThrow(() -> OrganizationRuleViolation.disallowedName(field));
    }

    static String requiredName(@Nullable String name, String field) {
        // #721: Spaces that do not break a line count as spaces too, as they do in the forms. U+0000 cannot be stored.
        if (name == null || name.indexOf('\0') >= 0) {
            throw OrganizationRuleViolation.invalidName(field);
        }
        int start = 0;
        int end = name.length();
        while (start < end && isSpace(name.charAt(start))) {
            start++;
        }
        while (end > start && isSpace(name.charAt(end - 1))) {
            end--;
        }
        if (start == end) {
            throw OrganizationRuleViolation.invalidName(field);
        }
        return name.substring(start, end);
    }

    private static boolean isSpace(char character) {
        return Character.isWhitespace(character) || Character.isSpaceChar(character) || character == '\uFEFF';
    }
}
