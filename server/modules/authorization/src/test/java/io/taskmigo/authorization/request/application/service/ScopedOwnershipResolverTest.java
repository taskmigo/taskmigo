package io.taskmigo.authorization.request.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.organization.model.ProjectInfo;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ScopedOwnershipResolverTest {

    private final OrganizationService organizations = mock(OrganizationService.class);
    private final ProjectService projects = mock(ProjectService.class);
    private final UUID actor = UUID.randomUUID();
    private final UUID organization = UUID.randomUUID();
    private final UUID project = UUID.randomUUID();

    /**
     * Verifies that an explicit Project selection never falls back to an Organization.
     *
     * Given: a missing Organization, missing Project, or Project outside the selected Organization.
     * Expect: no owner is returned, and missing selections do not trigger lookups.
     */
    @Test
    @DisplayName("refuses missing and mismatched selections")
    void refusesMissingAndMismatchedSelectionsWithoutFallback() {
        // Arrange: make authorization permissive so owner validation determines the result.
        var resolver = new ScopedOwnershipResolver(this.organizations, this.projects, (actor, owner) -> true);
        // Act and assert: absent selections are rejected before persistence is consulted.
        assertThat(resolver.resolve(this.actor, null, null, true, false)).isEmpty();
        assertThat(resolver.resolve(this.actor, this.organization, null, true, false)).isEmpty();
        verifyNoInteractions(this.organizations, this.projects);

        assertThat(resolver.resolve(this.actor, this.organization, this.project, true, false)).isEmpty();
        verifyNoInteractions(this.projects);
        when(this.organizations.find(this.organization)).thenReturn(Optional.of(organization()));
        when(this.projects.find(this.organization, this.project)).thenReturn(Optional.empty());
        assertThat(resolver.resolve(this.actor, this.organization, this.project, true, false)).isEmpty();
    }

    /**
     * Verifies that authorization receives the selected Project owner.
     *
     * Given: a decision allowing only one actor and one exact Project.
     * Expect: the selected owner is returned only for that actor.
     */
    @Test
    @DisplayName("checks authorization for the exact owner")
    void checksTheExactOwnerAndRefusesDeniedOperations() {
        // Arrange: permit exactly one actor and owner.
        when(this.organizations.find(this.organization)).thenReturn(Optional.of(organization()));
        when(this.projects.find(this.organization, this.project)).thenReturn(Optional.of(project(null)));
        var resolver = new ScopedOwnershipResolver(
            this.organizations,
            this.projects,
            (actor, owner) ->
                actor.equals(this.actor) && owner.equals(OwnershipContext.project(this.organization, this.project))
        );
        // Act and assert: a different actor does not inherit the decision.
        assertThat(resolver.resolve(this.actor, this.organization, this.project, true, false)).contains(
            OwnershipContext.project(this.organization, this.project)
        );
        assertThat(resolver.resolve(UUID.randomUUID(), this.organization, this.project, true, false)).isEmpty();
    }

    /**
     * Verifies the archived Project lifecycle boundary.
     *
     * Given: an archived Project and an otherwise allowed actor.
     * Expect: reads resolve while mutations are refused.
     */
    @Test
    @DisplayName("refuses mutations of archived projects")
    void permitsAuthorizedReadsButRefusesMutationsOfArchivedProjects() {
        // Arrange: authorization alone must not reopen an archived Project for changes.
        when(this.organizations.find(this.organization)).thenReturn(Optional.of(organization()));
        when(this.projects.find(this.organization, this.project)).thenReturn(Optional.of(project(Instant.EPOCH)));
        var resolver = new ScopedOwnershipResolver(this.organizations, this.projects, (actor, owner) -> true);
        // Act and assert: compare the same actor's read and mutation.
        assertThat(resolver.resolve(this.actor, this.organization, this.project, true, false)).isPresent();
        assertThat(resolver.resolve(this.actor, this.organization, this.project, true, true)).isEmpty();
    }

    private OrganizationInfo organization() {
        return new OrganizationInfo(this.organization, "org", "Organization", Instant.EPOCH);
    }

    private ProjectInfo project(@Nullable Instant archivedAt) {
        return new ProjectInfo(this.project, this.organization, "project", "Project", Instant.EPOCH, archivedAt);
    }
}
