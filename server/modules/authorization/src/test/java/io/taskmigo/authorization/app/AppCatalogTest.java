package io.taskmigo.authorization.app;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.object.application.service.ObjectAuthorizationService;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression;
import io.taskmigo.authorization.object.model.ObjectAuthorizationPredicateModels;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.service.RequestAuthorizationService;
import io.taskmigo.authorization.request.application.service.StatementArtifactFactory;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.language.LanguageCompiler;
import io.taskmigo.query.QueryFieldContext;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("requirement:WORKSPACE-UI-0002")
@Tag("issue:617")
class AppCatalogTest {

    private final ListAppsQuerySchema schema = new ListAppsQuerySchema();
    private final AppCatalog catalog = new AppCatalog(this.schema);

    /**
     * Verifies every operator an Object Statement may use on an app, evaluated by the real policy engine.
     *
     * Given: one Object Allow with the policy and the principal "alice".
     * Expect: exactly the apps for which the policy holds, in catalog order.
     */
    @ParameterizedTest
    @CsvSource(
        delimiter = ';',
        quoteCharacter = '`',
        textBlock = """
        object.code == "tickets"                                ; tickets
        "tickets" == object.code                                ; tickets
        object.code == "roles" || object.code == "audit"        ; roles,audit
        contains(object.code, "ticket")                         ; tickets,ticketTypes,ticketFields
        contains(object.code, "ticket") && object.code != "tickets" ; ticketTypes,ticketFields
        principal.username == "alice" && object.code == "users" ; users
        principal.username == "bob"                             ; ``
        object.code == "unknown"                                ; ``
        """
    )
    @DisplayName("lists the apps an object policy allows")
    void shouldListMatchingAppsWhenPolicyAllows(String policy, String expected) {
        assertThat(this.visible(statement(Effect.ALLOW, policy))).isEqualTo(
            Arrays.stream(expected.split(","))
                .filter(code -> !code.isEmpty())
                .toList()
        );
    }

    /**
     * Verifies default-deny and deny precedence for apps.
     *
     * Given: no Object Statement, then an Allow for all apps with a Deny for some of them.
     * Expect: no app, then every app except the denied ones.
     */
    @Test
    @DisplayName("hides apps without an allow and apps with a matching deny")
    void shouldHideAppsWhenNotAllowedOrDenied() {
        assertThat(this.visible()).isEmpty();
        assertThat(
            this.visible(statement(Effect.ALLOW, "true"), statement(Effect.DENY, "contains(object.code, \"t\")"))
        ).containsExactly("users", "groups", "roles");
    }

    /**
     * Verifies that a predicate made for another operation is never applied to apps.
     *
     * Given: a constant-true predicate with a foreign schema identity.
     * Expect: the catalog rejects it instead of listing every app.
     */
    @Test
    @DisplayName("rejects a predicate of another operation")
    void shouldRejectPredicateWhenSchemaDiffers() {
        assertThatThrownBy(() ->
            this.catalog.list(
                ObjectAuthorizationPredicateModels.wrap("other", new ObjectAuthorizationExpression.Literal(true))
            )
        ).isInstanceOf(IllegalArgumentException.class);
    }

    private List<String> visible(StatementInfo... statements) {
        ObjectAuthorizationTargetResolver targets = ObjectAuthorizationTargetResolver.all(List.of(this.schema));
        List<EffectiveStatement> effective = Arrays.stream(statements).map(EffectiveStatement::new).toList();
        RequestAuthorizationService requests = new RequestAuthorizationService(
            userId -> effective,
            new StatementArtifactFactory(new LanguageCompiler(), targets)
        );
        var context = requests
            .authorize(
                new AuthorizationPrincipal(UUID.randomUUID(), "alice"),
                new AuthorizationRequest("GET", "/api/v0/apps", Map.of())
            )
            .context();
        return this.catalog
            .list(
                new ObjectAuthorizationService(new LanguageCompiler(), targets).authorize(
                    context,
                    this.schema,
                    QueryFieldContext.empty()
                )
            )
            .stream()
            .map(AppInfo::code)
            .toList();
    }

    private static StatementInfo statement(Effect effect, String policy) {
        return new StatementInfo(
            UUID.randomUUID(),
            "apps-" + UUID.randomUUID(),
            null,
            effect,
            Scope.OBJECT,
            new TargetInfo(new ApiInfo("GET", "/api/v0/apps")),
            policy
        );
    }
}
