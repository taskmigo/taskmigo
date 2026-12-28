package io.taskmigo.web.security.accessscope;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.model.ProjectInfo;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("issue:702")
@Tag("requirement:AUTHORIZATION-BR-0034")
class AccessScopeSelectionUnitTest {

    private static final UUID ORGANIZATION = UUID.fromString("00000000-0000-4000-8000-0000000000a1");
    private static final UUID PROJECT = UUID.fromString("00000000-0000-4000-8000-0000000000b1");
    private static final String SELECTED = "organizationId=" + ORGANIZATION;

    private final OrganizationService organizations = mock(OrganizationService.class);
    private final ProjectService projects = mock(ProjectService.class);
    private final AccessScopes scopes = mock(AccessScopes.class);
    private final AccessScopeSelection selection = new AccessScopeSelection(
        this.organizations,
        this.projects,
        this.scopes
    );

    @BeforeEach
    void storeOrganizationAndProject() {
        when(this.organizations.find(ORGANIZATION)).thenReturn(
            Optional.of(new OrganizationInfo(ORGANIZATION, "first", "First", Instant.EPOCH))
        );
        this.storeProject(null);
        when(this.scopes.contains(any())).thenReturn(true);
    }

    /// Given: a request without a selection, among other parameters.
    /// Expect: the Instance, unless the operation needs a selection.
    @Test
    @DisplayName("selects the instance without a selection")
    void shouldSelectInstanceWhenNothingIsSelected() {
        assertThat(this.select(null, ScopeSupport.NONE)).contains(AccessScope.INSTANCE);
        assertThat(this.select("page=1&organizationid=x&x", ScopeSupport.OPTIONAL)).contains(AccessScope.INSTANCE);
        assertThat(this.select(null, ScopeSupport.REQUIRED)).isEmpty();
    }

    /// Given: an Organization and a Project of it, among other parameters and in another spelling.
    /// Expect: the most specific one is selected.
    @ParameterizedTest
    @EnumSource(value = ScopeSupport.class, names = "NONE", mode = EnumSource.Mode.EXCLUDE)
    @DisplayName("selects an organization or its project")
    void shouldSelectScopeWhenItExists(ScopeSupport support) {
        assertThat(this.select(SELECTED, support)).contains(AccessScope.organization(ORGANIZATION));
        assertThat(this.select("page=1&" + SELECTED + "&projectId=" + PROJECT, support)).contains(
            AccessScope.project(PROJECT)
        );
        assertThat(this.select("organization%49d=" + ORGANIZATION, support)).contains(
            AccessScope.organization(ORGANIZATION)
        );
    }

    /// Given: selections that are incomplete, repeated, malformed or unknown.
    /// Expect: nothing is selected.
    @ParameterizedTest
    @ValueSource(
        strings = {
            "organizationId=",
            "organizationId",
            "organizationId=%",
            "organizationId=%zz",
            "organizationId=0-0-0-0-1",
            "organizationId=00000000-0000-4000-8000-0000000000a2",
            "projectId=00000000-0000-4000-8000-0000000000b1",
            "organizationId=00000000-0000-4000-8000-0000000000a1&projectId=",
            "organizationId=00000000-0000-4000-8000-0000000000a1&projectId=00000000-0000-4000-8000-0000000000b2",
            "organizationId=00000000-0000-4000-8000-0000000000a1&organizationId=00000000-0000-4000-8000-0000000000a1",
            "organizationId=00000000-0000-4000-8000-0000000000a1&page=%",
        }
    )
    @DisplayName("selects nothing for a wrong selection")
    void shouldSelectNothingWhenSelectionIsWrong(String query) {
        assertThat(this.select(query, ScopeSupport.OPTIONAL)).isEmpty();
    }

    /// Given: an operation without support, and an Organization whose access rules are not set up.
    /// Expect: neither falls back to the Instance.
    @Test
    @DisplayName("never falls back to the instance")
    void shouldSelectNothingWhenScopeCannotBeUsed() {
        assertThat(this.select(SELECTED, ScopeSupport.NONE)).isEmpty();
        when(this.scopes.contains(any())).thenReturn(false);
        assertThat(this.select(SELECTED, ScopeSupport.OPTIONAL)).isEmpty();
    }

    /// Given: an archived Project.
    /// Expect: a read selects it and a change does not.
    @Test
    @DisplayName("selects an archived project only for reading")
    void shouldSelectArchivedProjectWhenMethodReads() {
        this.storeProject(Instant.EPOCH);
        String query = SELECTED + "&projectId=" + PROJECT;

        assertThat(this.selection.select(query, ScopeSupport.OPTIONAL, "GET")).contains(AccessScope.project(PROJECT));
        for (String method : new String[] { "POST", "PATCH", "DELETE", "PUT" }) {
            assertThat(this.selection.select(query, ScopeSupport.OPTIONAL, method)).isEmpty();
        }
    }

    private Optional<AccessScope> select(@Nullable String query, ScopeSupport support) {
        return this.selection.select(query, support, "PATCH");
    }

    private void storeProject(@Nullable Instant archivedAt) {
        when(this.projects.find(ORGANIZATION, PROJECT)).thenReturn(
            Optional.of(new ProjectInfo(PROJECT, ORGANIZATION, "one", "One", Instant.EPOCH, archivedAt))
        );
    }
}
