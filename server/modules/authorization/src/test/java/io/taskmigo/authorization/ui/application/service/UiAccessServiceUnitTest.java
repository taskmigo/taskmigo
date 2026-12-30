package io.taskmigo.authorization.ui.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.service.StatementArtifactFactory;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.authorization.ui.UiContext;
import io.taskmigo.authorization.ui.UiResource;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import io.taskmigo.language.LanguageCompiler;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/access")
class UiAccessServiceUnitTest {

    private static final String PAGE = "tickets.page";
    private static final String EDIT = "tickets.detail.actions.edit";
    private static final String SALARY = "tickets.create.custom-fields.salary";
    private static final String CAPITAL_SALARY = "tickets.create.custom-fields.Salary";

    /// Given: no UI Statement, only a Request Allow of everything.
    /// Expect: no part is allowed.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0039")
    @Tag("testcase:ACCESS-TC-0178:Hm4XtLs1")
    @DisplayName("allows no part without a UI allow")
    void shouldAllowNothingWithoutAUiAllow() {
        StatementInfo calls = new StatementInfo(
            UUID.randomUUID(),
            "call_everything",
            null,
            Effect.ALLOW,
            Scope.REQUEST,
            new TargetInfo(new ApiInfo("*", "/api/v0/.*")),
            "return true;"
        );

        assertThat(this.allowed(calls)).isEmpty();
    }

    /// Given: an Allow of everything, a Deny of one page and an Allow of an action whose condition cannot be evaluated.
    /// Expect: the page is denied, the failing condition hides only its action, and a condition that does not match
    /// changes nothing.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0039")
    @Tag("testcase:ACCESS-TC-0178:Hm4XtLs1")
    @DisplayName("lets a deny win and hides only what a failing condition targets")
    void shouldLetDenyWinAndKeepErrorsLocal() {
        assertThat(this.allowed(ui(Effect.ALLOW, "*"))).containsExactly(PAGE, EDIT, SALARY, CAPITAL_SALARY);
        assertThat(
            this.allowed(
                ui(Effect.ALLOW, "*"),
                ui(Effect.DENY, PAGE),
                ui(Effect.ALLOW, EDIT, "return request.method == \"GET\";"),
                ui(Effect.DENY, SALARY, "return principal.username == \"bob\";")
            )
        ).containsExactly(SALARY, CAPITAL_SALARY);
    }

    /// Given: a Deny of a Field key.
    /// Expect: the Field whose key differs only in case stays.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0022")
    @DisplayName("keeps fields whose keys differ only in case apart")
    void shouldKeepKeysThatDifferOnlyInCaseApart() {
        assertThat(this.allowed(ui(Effect.ALLOW, "*"), ui(Effect.DENY, CAPITAL_SALARY))).containsExactly(
            PAGE,
            EDIT,
            SALARY
        );
    }

    /// Given: an action that was renamed twice, with a Deny or an Allow of an old name.
    /// Expect: a Deny of any old name hides it, also with a wider Allow, and an Allow of an old name shows nothing.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @Tag("testcase:ACCESS-TC-0186:NmZRxbBS")
    @DisplayName("applies only a deny of an old name")
    void shouldApplyOnlyADenyOfAnOldName() {
        for (String oldName : List.of("tickets.edit", "tickets.editor")) {
            assertThat(this.allowed(ui(Effect.ALLOW, "*"), ui(Effect.DENY, oldName))).doesNotContain(EDIT);
            assertThat(this.allowed(ui(Effect.ALLOW, oldName))).isEmpty();
        }
    }

    private List<String> allowed(StatementInfo... statements) {
        List<EffectiveStatement> effective = Arrays.stream(statements).map(EffectiveStatement::new).toList();
        ObjectAuthorizationTargetResolver targets = (method, pathMatcher) -> List.of();
        UiResourceCatalog catalog = mock(UiResourceCatalog.class);
        when(catalog.resources(any())).thenReturn(
            Stream.of(PAGE, EDIT, SALARY, CAPITAL_SALARY)
                .map(id ->
                    new UiResource(
                        id,
                        id,
                        UiContext.ORGANIZATION,
                        id.equals(EDIT) ? List.of("tickets.editor", "tickets.edit") : List.of()
                    )
                )
                .toList()
        );
        return new UiAccessService(
            (userId, accessScope) -> effective,
            new StatementArtifactFactory(new LanguageCompiler(), targets),
            mock(EffectiveRoleResolver.class),
            catalog
        ).allowed(new AuthorizationPrincipal(UUID.randomUUID(), "ann"), AccessScope.INSTANCE);
    }

    private static StatementInfo ui(Effect effect, String resource) {
        return ui(effect, resource, "return true;");
    }

    private static StatementInfo ui(Effect effect, String resource, String policy) {
        return new StatementInfo(
            UUID.randomUUID(),
            "statement-" + UUID.randomUUID(),
            null,
            effect,
            Scope.UI,
            TargetInfo.ofUi(resource),
            policy
        );
    }
}
