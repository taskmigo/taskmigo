package io.taskmigo.authorization.request.application.service;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.object.AccessScopeFields;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.object.application.service.ObjectAuthorizationService;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementTargetPathMatcher;
import io.taskmigo.authorization.ui.UiResourcePattern;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import io.taskmigo.language.LanguageCompiler;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryFieldDescriptor;
import io.taskmigo.query.QueryOperator;
import io.taskmigo.query.QueryPath;
import io.taskmigo.query.QuerySchemaView;
import io.taskmigo.query.TypeDescriptor;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("feature/access")
class RuntimeStatementPolicyValidatorUnitTest {

    private final RuntimeStatementPolicyValidator validator = validator();

    /**
     * Verifies Statements that authorization can evaluate are accepted.
     *
     * Given: Request and Object Statements that are valid for every operation their target covers, including an Object
     * target that names one concrete resource and therefore matches no route template.
     * Expect: validation completes without an error.
     */
    @ParameterizedTest(name = "{0} {1} {2}")
    @CsvSource(
        delimiter = '|',
        value = {
            "REQUEST | /api/v0/.*       | return request.method == \"GET\";",
            "REQUEST | /api/v0/items    | 'return request.body.tags == null || \"a\" in request.body.tags;'",
            "REQUEST | '/api/v0/(items|notes)' | const tags = request.body.tags; return tags == null;",
            "REQUEST | /api/v0/items    | return request.body != null && request.body.tags != null;",
            "OBJECT  | /api/v0/users    | object.username == principal.username",
            "OBJECT  | /api/v0/.*       | true",
            "OBJECT  | /api/v0/users/42 | true",
            "OBJECT  | /api/v0/items    | object.active == true && contains(object.title, principal.username)",
            "OBJECT  | /api/v0/items    | object.owner == \"0198b1c2-0000-7000-8000-000000000001\"",
        }
    )
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("accepts statements that authorization can evaluate")
    void shouldAcceptStatementWhenAuthorizationCanEvaluateIt(Scope scope, String path, String policy) {
        // Act + Assert
        assertThatCode(() ->
            this.validator.validate(scope, "GET", path, policy, Applicability.ALL)
        ).doesNotThrowAnyException();
    }

    /**
     * Verifies Statements that would deny every request they cover are rejected with the reason.
     *
     * Given: a malformed path, malformed syntax, a non-Boolean result, an unknown field, an unsupported operator, a
     * Request program used as an Object policy, a field that only one of two covered operations has, a list that
     * the covered operations do not all accept, however the condition gets to it, and conditions that only the
     * database would refuse: an attribute alone, contains outside an attribute, a malformed fixed value.
     * Expect: validation fails with an AuthorizationException that names the problem.
     */
    @ParameterizedTest(name = "{0} {1} {2}")
    @CsvSource(
        delimiter = '|',
        value = {
            "REQUEST | [             | return true;                 | not a valid regular expression",
            "REQUEST | /api/v0/users | return request.method == ;   | line 1, column 26",
            "REQUEST | /api/v0/users | return request.method;       | must be true or false",
            "REQUEST | /api/v0/users | return request.host == \"a\"; | Invalid Statement policy",
            "REQUEST | /api/v0/items | return request.body.tag == null;     | request.body.tag (line 1, column 8)",
            "REQUEST | /api/v0/items | if (request.method == \"PUT\") { return request.body.tag == null; } return true; | body.tag",
            "REQUEST | /api/v0/items | const tag = request.body.tag; return true; | request.body.tag",
            "REQUEST | /api/v0/items | return request.body.tags.first == null;    | request.body.tags.first",
            "REQUEST | /api/v0/items | const body = request.body; return body.tag == null; | unknown local path: tag",
            "REQUEST | /api/v0/nothing | return request.body.tags == null; | request.body.tags",
            "REQUEST | /api/v0/.*    | return request.body.users == null;   | request.body.users",
            "OBJECT  | /api/v0/users | object.username              | must be true or false",
            "OBJECT  | /api/v0/users | object.missing == \"a\"      | Invalid Statement policy",
            "OBJECT  | /api/v0/users | object.username > \"a\"      | operator is not supported",
            "OBJECT  | /api/v0/users | return true;                 | Invalid Statement policy",
            "OBJECT  | /api/v0/.*    | object.username == \"a\"     | tickets",
            "OBJECT  | /api/v0/items | object.active              | needs a comparison",
            "OBJECT  | /api/v0/items | object.active && contains(object.title, \"a\") | needs a comparison",
            "OBJECT  | /api/v0/items | contains(principal.username, object.title) | contains must search",
            "OBJECT  | /api/v0/items | object.owner == \"abc\"      | not a valid UUID value",
        }
    )
    @Tag("testcase:ACCESS-TC-0287:0gHcxo0o")
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("[#630] [#635] [#739] rejects statements that authorization cannot evaluate")
    void shouldRejectStatementWhenAuthorizationCannotEvaluateIt(
        Scope scope,
        String path,
        String policy,
        String reason
    ) {
        // Act + Assert
        assertThatThrownBy(() -> this.validator.validate(scope, "GET", path, policy, Applicability.ALL))
            .isInstanceOf(AuthorizationException.class)
            .hasMessageContaining(reason);
    }

    /// Given: UI conditions about the User, one that reads the request and one that is not a truth value.
    /// Expect: only the first is accepted, because no request exists when a screen is decided.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("accepts a UI condition about the principal and refuses one about a request")
    void shouldValidateUiStatements() {
        // Act + Assert
        assertThatCode(() ->
            this.validator.validateUi("tickets.*", "return principal.username == \"ann\";", Applicability.ALL)
        ).doesNotThrowAnyException();
        assertThatThrownBy(() ->
            this.validator.validateUi("tickets.*", "return request.method == \"GET\";", Applicability.ALL)
        )
            .isInstanceOf(AuthorizationException.class)
            .hasMessageContaining("Invalid Statement policy");
        assertThatThrownBy(() -> this.validator.validateUi("tickets.*", "return 1;", Applicability.ALL))
            .isInstanceOf(AuthorizationException.class)
            .hasMessageContaining("true or false");
        assertThatThrownBy(() -> this.validator.validateUi("tickets", "return true;", Applicability.ALL))
            .isInstanceOf(AuthorizationException.class)
            .hasMessageContaining("target.ui.resource");
    }

    /**
     * Verifies that a UI Statement is accepted only for a part that exists.
     *
     * Given: a user interface that has only the Tickets page.
     * Expect: a target that names another part is refused with that name.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("refuses a UI target that names no part of the user interface")
    void shouldRefuseUiTargetWhenNothingMatches() {
        // Act + Assert
        assertThatThrownBy(() -> this.validator.validateUi("tickets.nothing", "return true;", Applicability.ALL))
            .isInstanceOf(AuthorizationException.class)
            .hasMessageContaining("tickets.nothing");
    }

    private static RuntimeStatementPolicyValidator validator() {
        LanguageCompiler compiler = new LanguageCompiler();
        ObjectAuthorizationTargetResolver targets = (method, pathMatcher) ->
            Stream.of(
                schema("users", descriptor("username", String.class)),
                schema("tickets", descriptor("title", String.class)),
                schema(
                    "items",
                    descriptor("active", Boolean.class),
                    descriptor("owner", UUID.class),
                    descriptor("title", String.class, QueryOperator.CONTAINS)
                )
            )
                .filter(schema -> pathMatcher.matches("/api/v0/" + schema.operation()))
                .toList();
        return new RuntimeStatementPolicyValidator(
            new StatementArtifactFactory(
                compiler,
                targets,
                RuntimeStatementPolicyValidatorUnitTest::bodyLists,
                AccessScopeFields.NONE
            ),
            new ObjectAuthorizationService(compiler, targets),
            targets,
            onlyTheTicketsPage()
        );
    }

    private static UiResourceCatalog onlyTheTicketsPage() {
        UiResourceCatalog catalog = mock(UiResourceCatalog.class);
        when(catalog.matchesAny(any(), any())).thenAnswer(call ->
            call.<UiResourcePattern>getArgument(0).matches("tickets.page")
        );
        return catalog;
    }

    /// Items accept tags and users, notes only tags.
    private static Set<String> bodyLists(String method, StatementTargetPathMatcher target) {
        if (target.matches("/api/v0/notes")) {
            return Set.of("tags");
        }
        return target.matches("/api/v0/items") ? Set.of("tags", "users") : Set.of();
    }

    private static QueryFieldDescriptor descriptor(String field, Class<?> type) {
        return descriptor(field, type, QueryOperator.EQ);
    }

    private static QueryFieldDescriptor descriptor(String field, Class<?> type, QueryOperator operator) {
        return new QueryFieldDescriptor(QueryPath.of(field), TypeDescriptor.of(type), false, Set.of(operator));
    }

    private static QuerySchemaView schema(String operation, QueryFieldDescriptor... fields) {
        return new QuerySchemaView() {
            @Override
            public String operation() {
                return operation;
            }

            @Override
            public Collection<QueryFieldDescriptor> fields(QueryFieldContext context) {
                return List.of(fields);
            }
        };
    }
}
