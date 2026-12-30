package io.taskmigo.migration.history;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/installation")
class ProductVersionUnitTest {

    /// Given numeric versions and a snapshot, expect semantic ordering rather than lexicographic ordering.
    @Test
    @DisplayName("compares product versions numerically and snapshots before releases")
    void shouldCompareProductVersions() {
        // Arrange
        var snapshot = ProductVersion.parse("1.0.10-SNAPSHOT");
        var release = ProductVersion.parse("1.0.10");

        // Act + Assert
        assertThat(snapshot.snapshot()).isTrue();
        assertThat(release.snapshot()).isFalse();
        assertThat(snapshot).isLessThan(release);
        assertThat(ProductVersion.parse("1.0.9")).isLessThan(snapshot);
        assertThat(release).isLessThan(ProductVersion.parse("1.1.0"));
        assertThatThrownBy(() -> ProductVersion.parse("01.0.0")).isInstanceOf(IllegalArgumentException.class);
    }
}
