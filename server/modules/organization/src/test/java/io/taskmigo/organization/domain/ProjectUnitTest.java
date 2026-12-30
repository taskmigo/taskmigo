package io.taskmigo.organization.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/organizations")
class ProjectUnitTest {

    /**
     * Verifies that archiving keeps Project identity and prevents mutation.
     *
     * Given: an active Project created at 2026-01-01T00:00:00Z.
     * Expect: archive records the supplied time, preserves its IDs, key and name, and reports the Project inactive.
     */
    @Tag("testcase:WORKSPACE-TC-0031:sYv_HSjU")
    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("preserves Project identity when it is archived")
    void shouldPreserveProjectIdentityWhenItIsArchived() {
        // Arrange
        UUID projectId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();
        Project project = new Project(
            projectId,
            organizationId,
            ProjectKey.of("delivery"),
            "Delivery",
            Instant.parse("2026-01-01T00:00:00Z"),
            null
        );
        Instant archivedAt = Instant.parse("2026-01-02T00:00:00Z");

        // Act
        Project archived = project.archive(archivedAt);

        // Assert
        assertThat(archived.id()).isEqualTo(projectId);
        assertThat(archived.organizationId()).isEqualTo(organizationId);
        assertThat(archived.key().value()).isEqualTo("delivery");
        assertThat(archived.name()).isEqualTo("Delivery");
        assertThat(archived.archivedAt()).isEqualTo(archivedAt);
        assertThat(archived.active()).isFalse();
    }

    /**
     * Verifies that restore reopens the same Project without changing its creation identity.
     *
     * Given: an archived Project with a stable Organization, ID, key, name and creation time.
     * Expect: restore clears only archived state and the Project reports active.
     */
    @Tag("testcase:WORKSPACE-TC-0031:sYv_HSjU")
    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("restores an archived Project without changing its identity")
    void shouldRestoreProjectWhenItIsArchived() {
        // Arrange
        Instant createdAt = Instant.parse("2026-01-01T00:00:00Z");
        Project archived = new Project(
            UUID.randomUUID(),
            UUID.randomUUID(),
            ProjectKey.of("delivery"),
            "Delivery",
            createdAt,
            Instant.parse("2026-01-02T00:00:00Z")
        );

        // Act
        Project restored = archived.restore();

        // Assert
        assertThat(restored.id()).isEqualTo(archived.id());
        assertThat(restored.organizationId()).isEqualTo(archived.organizationId());
        assertThat(restored.key()).isEqualTo(archived.key());
        assertThat(restored.name()).isEqualTo(archived.name());
        assertThat(restored.createdAt()).isEqualTo(createdAt);
        assertThat(restored.archivedAt()).isNull();
        assertThat(restored.active()).isTrue();
    }
}
