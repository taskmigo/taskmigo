package io.taskmigo.authorization.request.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/access")
@Tag("feature/organizations")
class AccessibleScopesUnitTest {

    private static final AuthorizationPrincipal CALLER = new AuthorizationPrincipal(UUID.randomUUID(), "member");

    private static final List<AuthorizationRequest> PAGES = List.of(
        new AuthorizationRequest("GET", "/api/v0/tickets", Map.of())
    );

    /// Given: request Allows in two Projects and an Organization, and a Deny and an Object Allow in other Projects.
    /// Expect: only the Projects with a request Allow are candidates.
    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("names only the Projects in which a request can be allowed")
    void shouldNameProjectsWithRequestAllow() {
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();

        AccessibleScopesService scopes = holding(
            statement(Effect.ALLOW, Scope.REQUEST, inProject(first)),
            statement(Effect.ALLOW, Scope.REQUEST, inProject(second)),
            statement(Effect.ALLOW, Scope.REQUEST, Applicability.exact(AccessScope.organization(UUID.randomUUID()))),
            statement(Effect.ALLOW, Scope.REQUEST, Applicability.everyOf(AccessScope.Type.ORGANIZATION)),
            statement(Effect.DENY, Scope.REQUEST, inProject(UUID.randomUUID())),
            statement(Effect.ALLOW, Scope.OBJECT, inProject(UUID.randomUUID()))
        );

        assertThat(scopes.candidates(AccessScope.Type.PROJECT, CALLER, PAGES)).containsExactlyInAnyOrder(first, second);
    }

    /// Given: a request Allow that applies everywhere or in every Project.
    /// Expect: every Project can be an answer.
    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("leaves every Project as a candidate when an Allow applies to all of them")
    void shouldKeepEveryProjectWhenAllowAppliesToAll() {
        for (Applicability applicability : List.of(
            Applicability.ALL,
            Applicability.everyOf(AccessScope.Type.PROJECT)
        )) {
            AccessibleScopesService scopes = holding(statement(Effect.ALLOW, Scope.REQUEST, applicability));

            assertThat(scopes.candidates(AccessScope.Type.PROJECT, CALLER, PAGES)).isNull();
        }
    }

    /// Given: a request Allow in one Project, and an Allow in every Project for a request that opens none of them.
    /// Expect: only the named Project is a candidate, so that no other Project is loaded.
    @Test
    @Tag("requirement:WORKSPACE-FR-0002")
    @DisplayName("ignores an Allow of every Project that covers none of the requests")
    void shouldIgnoreAllowOfOtherRequests() {
        UUID named = UUID.randomUUID();

        AccessibleScopesService scopes = holding(
            statement(Effect.ALLOW, Scope.REQUEST, inProject(named)),
            statement(Effect.ALLOW, Scope.REQUEST, Applicability.ALL, "/api/v0/tickets/.*/history")
        );

        assertThat(scopes.candidates(AccessScope.Type.PROJECT, CALLER, PAGES)).containsExactly(named);
    }

    private static AccessibleScopesService holding(StatementInfo... statements) {
        List<EffectiveStatement> held = Stream.of(statements).map(EffectiveStatement::new).toList();
        return new AccessibleScopesService(
            _ -> held,
            mock(StatementArtifactFactory.class),
            mock(EffectiveRoleResolver.class)
        );
    }

    private static Applicability inProject(UUID id) {
        return Applicability.exact(AccessScope.project(id));
    }

    private static StatementInfo statement(Effect effect, Scope scope, Applicability applicability) {
        return statement(effect, scope, applicability, "/api/v0/.*");
    }

    private static StatementInfo statement(Effect effect, Scope scope, Applicability applicability, String path) {
        return new StatementInfo(
            UUID.randomUUID(),
            "statement",
            null,
            effect,
            scope,
            new TargetInfo(new ApiInfo("GET", path)),
            "true",
            AccessScope.INSTANCE,
            applicability
        );
    }
}
