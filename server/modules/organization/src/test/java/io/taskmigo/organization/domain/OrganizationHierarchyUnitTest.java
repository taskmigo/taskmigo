package io.taskmigo.organization.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.organization.model.DefaultOrganization;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/organizations")
class OrganizationHierarchyUnitTest {

    private static final Instant CREATED = Instant.parse("2026-01-01T00:00:00Z");
    private static final Instant ARCHIVED = Instant.parse("2026-02-01T00:00:00Z");

    /**
     * Verifies that an Organization is never placed below itself.
     *
     * Given: a chain of three Organizations.
     * Expect: moving the first below itself, its child or its grandchild is refused.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0003")
    @Tag("requirement:WORKSPACE-AC-0006")
    @DisplayName("refuses a move below the Organization itself or a descendant")
    void shouldRefuseMoveWhenItWouldFormCycle() {
        // Arrange
        List<Organization> chain = chain(3);
        OrganizationHierarchy hierarchy = new OrganizationHierarchy(chain);

        // Act + Assert
        for (Organization target : chain) {
            assertConflict(() -> hierarchy.move(chain.getFirst(), target.id()), "below itself");
        }
    }

    /**
     * Verifies the deepest allowed level for a new Organization.
     *
     * Given: a chain of five Organizations.
     * Expect: a new one fits below level four and is refused below level five.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0003")
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("allows a new Organization on level five and not on level six")
    void shouldRefuseNewOrganizationWhenItWouldBeOnLevelSix() {
        // Arrange
        List<Organization> chain = chain(5);
        OrganizationHierarchy hierarchy = new OrganizationHierarchy(chain);

        // Act + Assert
        hierarchy.requirePlaceForNew(null);
        hierarchy.requirePlaceForNew(chain.get(3).id());
        assertConflict(() -> hierarchy.requirePlaceForNew(chain.get(4).id()), "at most 5 levels");
    }

    /**
     * Verifies that a move counts everything that it takes along, archived Organizations included.
     *
     * Given: a chain of five, and a separate root whose only child is archived.
     * Expect: the root fits below level three and is refused below level four.
     */
    @Test
    @Tag("requirement:WORKSPACE-BR-0003")
    @Tag("requirement:WORKSPACE-AC-0006")
    @DisplayName("counts archived descendants when an Organization is moved")
    @Tag("testcase:WORKSPACE-TC-0179:ieWe3Xe3")
    void shouldRefuseMoveWhenArchivedDescendantWouldBeOnLevelSix() {
        // Arrange
        List<Organization> chain = chain(5);
        Organization root = organization(null, null);
        List<Organization> all = new ArrayList<>(chain);
        all.add(root);
        all.add(organization(root.id(), ARCHIVED));
        OrganizationHierarchy hierarchy = new OrganizationHierarchy(all);

        // Act
        Organization moved = hierarchy.move(root, chain.get(2).id());

        // Assert
        assertThat(moved.parentId()).isEqualTo(chain.get(2).id());
        assertConflict(() -> hierarchy.move(root, chain.get(3).id()), "at most 5 levels");
    }

    /**
     * Verifies which parents are refused.
     *
     * Given: an active root, an archived root and an identity that no Organization has.
     * Expect: neither a new Organization nor a move is accepted below the archived or the unknown one.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0003")
    @DisplayName("refuses an archived or unknown parent")
    void shouldRefuseParentWhenItIsArchivedOrUnknown() {
        // Arrange
        Organization active = organization(null, null);
        Organization archived = organization(null, ARCHIVED);
        OrganizationHierarchy hierarchy = new OrganizationHierarchy(List.of(active, archived));

        // Act + Assert
        assertConflict(() -> hierarchy.requirePlaceForNew(archived.id()), "parent Organization is archived");
        assertConflict(() -> hierarchy.move(active, archived.id()), "parent Organization is archived");
        assertThatThrownBy(() -> hierarchy.move(active, UUID.randomUUID())).isInstanceOfSatisfying(
            OrganizationRuleViolation.class,
            violation -> assertThat(violation.reason()).isEqualTo(OrganizationRuleViolation.Reason.UNKNOWN_PARENT)
        );
    }

    /**
     * Verifies when an Organization can be archived and restored.
     *
     * Given: a parent with an active child, the same parent with an archived child, and the default Organization.
     * Expect: only the parent without an active child can be archived, and the child is restored only below an active
     * parent.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @Tag("requirement:WORKSPACE-AC-0008")
    @DisplayName("archives only without an active child and restores only below an active parent")
    void shouldGuardArchiveStateWhenRelativesHaveAnotherState() {
        // Arrange
        Organization parent = organization(null, null);
        Organization child = organization(parent.id(), null);
        Organization archivedChild = child.archive(ARCHIVED);
        Organization standard = new Organization(
            DefaultOrganization.ID,
            OrganizationKey.of("default"),
            "Default",
            null,
            CREATED,
            null
        );

        // Act
        Organization archived = new OrganizationHierarchy(List.of(parent, archivedChild)).archive(parent, ARCHIVED);
        Organization restored = new OrganizationHierarchy(List.of(parent, archivedChild)).restore(archivedChild);

        // Assert
        assertThat(archived.archivedAt()).isEqualTo(ARCHIVED);
        assertThat(restored).isEqualTo(child);
        assertConflict(
            () -> new OrganizationHierarchy(List.of(parent, child)).archive(parent, ARCHIVED),
            "active child"
        );
        assertConflict(
            () -> new OrganizationHierarchy(List.of(archived, archivedChild)).restore(archivedChild),
            "parent Organization is archived"
        );
        assertConflict(
            () -> new OrganizationHierarchy(List.of(standard)).archive(standard, ARCHIVED),
            "default Organization cannot be archived"
        );
    }

    /**
     * Verifies that archiving works when the clock of the server is behind the one that created the Organization.
     *
     * Given: an Organization and a clock that shows a time before its creation.
     * Expect: it is archived with the time of its creation.
     */
    @Test
    @Tag("requirement:WORKSPACE-FR-0004")
    @DisplayName("never archives before the creation when server clocks differ")
    @Tag("testcase:WORKSPACE-TC-0115:BPdilwqd")
    void shouldUseCreationTimeWhenClockIsBehind() {
        // Arrange
        Organization organization = organization(null, null);
        OrganizationHierarchy hierarchy = new OrganizationHierarchy(List.of(organization));

        // Act
        Organization archived = hierarchy.archive(organization, CREATED.minusSeconds(1));

        // Assert
        assertThat(archived.archivedAt()).isEqualTo(CREATED);
    }

    private static void assertConflict(ThrowingCallable change, String message) {
        assertThatThrownBy(change)
            .hasMessageContaining(message)
            .isInstanceOfSatisfying(OrganizationRuleViolation.class, violation ->
                assertThat(violation.reason()).isEqualTo(OrganizationRuleViolation.Reason.CONFLICTING_STATE)
            );
    }

    private static List<Organization> chain(int levels) {
        List<Organization> chain = new ArrayList<>();
        for (int level = 0; level < levels; level++) {
            chain.add(organization(level == 0 ? null : chain.getLast().id(), null));
        }
        return List.copyOf(chain);
    }

    private static Organization organization(@Nullable UUID parentId, @Nullable Instant archivedAt) {
        UUID id = UUID.randomUUID();
        return new Organization(id, OrganizationKey.of("organization-" + id), "Name", parentId, CREATED, archivedAt);
    }
}
