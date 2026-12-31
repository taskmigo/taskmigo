package io.taskmigo.identity.user.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/people")
class JpaOrganizationPeopleDirectoryUnitTest {

    /// Other changes of several Users lock them in the order of `UUID.compareTo`, so a bulk lock has to keep it, or two
    /// of them could wait for each other.
    @Test
    @DisplayName("locks several Users in the order of their Java ids")
    void shouldLockInTheOrderOfOtherChanges() {
        UUID low = UUID.fromString("10000000-0000-4000-8000-000000000000");
        UUID middle = UUID.fromString("70000000-0000-4000-8000-000000000000");
        UUID high = UUID.fromString("f0000000-0000-4000-8000-000000000000");

        List<List<UUID>> batches = JpaOrganizationPeopleDirectory.lockOrder(List.of(low, high, middle));

        // Each batch is locked in the order of the database, which compares ids without a sign.
        List<UUID> locked = batches
            .stream()
            .flatMap(batch -> batch.stream().sorted((one, other) -> one.toString().compareTo(other.toString())))
            .toList();
        assertThat(locked).containsExactlyElementsOf(Stream.of(low, middle, high).sorted().toList());
        assertThat(JpaOrganizationPeopleDirectory.lockOrder(List.of(low))).containsExactly(List.of(low));
        assertThat(JpaOrganizationPeopleDirectory.lockOrder(List.of())).isEmpty();
    }
}
