package io.taskmigo.web.api.v0.app;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Tag("requirement:WORKSPACE-UI-0002")
@Tag("issue:617")
class AppApiIntegrationTest extends ApiIntegrationTestSupport {

    private final SubjectGrantAssignmentService grants;
    private final UserService users;

    AppApiIntegrationTest(SubjectGrantAssignmentService grants, UserService users) {
        this.grants = grants;
        this.users = users;
    }

    /**
     * Verifies that Object Statements filter the apps in the response.
     *
     * Given: two installed apps, a User whose Object Allow covers every page, then the same User with a deny.
     * Expect: the codes of both apps, ordered by app and page, each once; then only the code without a deny.
     */
    @Test
    @DisplayName("filters the apps by object statements")
    void shouldFilterAppsWhenObjectStatementsRestrictVisibility() {
        assertThat(this.apps()).containsExactly("catalog.search", "books", "library.authors");

        this.withDeny("object", "contains(object.code, \"library\") || object.code == \"books\"", () ->
            assertThat(this.apps()).containsExactly("catalog.search")
        );
    }

    /**
     * Verifies that the app list has no exception from Request Authorization.
     *
     * Given: a User with a matching request deny.
     * Expect: the list is refused with HTTP 403.
     */
    @Test
    @DisplayName("refuses the app list when a request statement denies it")
    void shouldRefuseAppsWhenRequestStatementDenies() {
        this.withDeny("request", "return true;", () -> assertThat(this.api().getStatus("/api/v0/apps")).isEqualTo(403));
    }

    /**
     * Verifies that the list has all that the navigation shows, in the requested language.
     *
     * Given: the code "books" with one page in the navigation, whose Vietnamese texts have a title but no description.
     * Expect: one link with the Vietnamese title and the English description, and no link for "library.authors".
     */
    @Test
    @DisplayName("lists the navigation links in the requested language")
    void shouldListLinksWhenPagesAreInNavigation() {
        // Act
        JsonNode apps = this.json("/api/v0/apps?locale=vi").path("data");

        // Assert
        JsonNode link = apps.at("/1/links/0");
        assertThat(apps.at("/1/links").size()).isEqualTo(1);
        assertThat(link.path("label").asString()).isEqualTo("Sách");
        assertThat(link.path("description").asString()).isEqualTo("Everything to read");
        assertThat(link.path("path").asString()).isEqualTo("/library/books");
        assertThat(link.path("group").asString()).isEqualTo("team");
        assertThat(link.path("icon").asString()).isEqualTo("book");
        assertThat(apps.at("/2/links").size()).isZero();
    }

    /**
     * Verifies that a page comes with everything needed to show it, in the requested language.
     *
     * Given: the page of one book, which follows the list of books.
     * Expect: its title, its parent with the Vietnamese title, the addresses of the app, the parameter in the path, the declared
     * operations, the page file as JSON, and the texts of the app with English in place of a missing translation.
     */
    @Test
    @DisplayName("reads a page with its parameters and texts")
    void shouldReadPageWhenVisible() {
        // Act
        JsonNode page = this.json(page("/library/books/42") + "&locale=vi").path("data");

        // Assert
        assertThat(page.path("id").asString()).isEqualTo("book");
        assertThat(page.path("version").asString()).isEqualTo("1.0.0");
        assertThat(page.path("title").asString()).isEqualTo("Book");
        assertThat(page.at("/parents/0/title").asString()).isEqualTo("Sách");
        assertThat(page.at("/parents/0/path").asString()).isEqualTo("/library/books");
        assertThat(page.at("/pages/book").asString()).isEqualTo("/library/books/{bookId}");
        assertThat(page.at("/params/bookId").asString()).isEqualTo("42");
        assertThat(page.path("operations").valueStream().map(JsonNode::asString)).containsExactly("users.list");
        assertThat(page.at("/definition/layout/0/props/id").asString()).isEqualTo("$params.bookId");
        assertThat(page.at("/messages/books/title").asString()).isEqualTo("Sách");
        assertThat(page.at("/messages/books/description").asString()).isEqualTo("Everything to read");
    }

    /**
     * Verifies that a fixed path is not taken for the value of a parameter.
     *
     * Given: the pages "/library/books/{bookId}" and, after it, "/library/books/new".
     * Expect: "/library/books/new" gives the page "newBook".
     */
    @Test
    @DisplayName("prefers a page with a fixed path")
    void shouldPreferFixedPathWhenParameterAlsoMatches() {
        assertThat(this.json(page("/library/books/new")).at("/data/id").asString()).isEqualTo("newBook");
    }

    /**
     * Verifies that a page the User may not see looks the same as a page that does not exist.
     *
     * Given: a path without a page, and a visible page before and after an object deny.
     * Expect: HTTP 404 for both, and HTTP 200 for the visible page before the deny.
     */
    @Test
    @DisplayName("answers 404 for a page that does not exist or is hidden")
    void shouldAnswer404WhenPageIsMissingOrHidden() {
        assertThat(this.api().getStatus(page("/library/unknown"))).isEqualTo(404);
        assertThat(this.api().getStatus(page("/library/authors"))).isEqualTo(200);

        this.withDeny("object", "/api/v0/apps(/.*)?", "object.code == \"library.authors\"", () -> {
            assertThat(this.api().getStatus(page("/library/authors"))).isEqualTo(404);
            assertThat(this.apps()).containsExactly("catalog.search", "books");
        });
    }

    private static String page(String path) {
        return "/api/v0/apps/pages?path=" + path;
    }

    private JsonNode json(String path) {
        return JsonMapper.builder().build().readTree(this.api().get(path));
    }

    private List<String> apps() {
        return this.json("/api/v0/apps")
            .path("data")
            .valueStream()
            .map(app -> app.path("code").asString())
            .toList();
    }

    private void withDeny(String scope, String policy, Runnable assertion) {
        this.withDeny(scope, "/api/v0/apps", policy, assertion);
    }

    private void withDeny(String scope, String path, String policy, Runnable assertion) {
        UUID systemUserId = this.users.findForAuthentication("system").orElseThrow().id();
        UUID deny = this.api()
            .statements()
            .create(
                new CreateStatementRequest(
                    "apps-" + UUID.randomUUID(),
                    null,
                    "deny",
                    scope,
                    new StatementTarget(new StatementApiTarget("GET", path)),
                    policy
                )
            );
        DirectStatements.replace(this.grants, systemUserId, List.of(deny));
        try {
            assertion.run();
        } finally {
            DirectStatements.replace(this.grants, systemUserId, List.of());
        }
    }
}
