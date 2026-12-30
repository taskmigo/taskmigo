package io.taskmigo.web.security;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.DirectStatements;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import io.taskmigo.web.security.objectauthorization.ApiRoute;
import io.taskmigo.web.security.objectauthorization.ApiRouteCatalog;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/// Sends addresses exactly as written to the running server, because a client library or a mocked request could change
/// them on the way.
///
/// The caller may do everything except what a narrow Deny names, so a request that gets past the Deny would succeed.
@Tag("requirement:AUTHORIZATION-BR-0012")
@Tag("requirement:AUTHORIZATION-BR-0014")
@Tag("feature/access")
class ApiAddressIntegrationTest extends ApiIntegrationTestSupport {

    private static final String ID = "0a1b2c3d-0000-4000-8000-00000000abcd";
    /// An address that hides its version gets the general error body, because no version of the API owns it.
    private static final String REFUSED_WITHOUT_ENVELOPE = "400 ";
    private static final HttpClient HTTP = HttpClient.newHttpClient();
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final SubjectGrantAssignmentService grants;
    private final UserService users;
    private final ApiRouteCatalog routes;
    private String token = "";

    ApiAddressIntegrationTest(SubjectGrantAssignmentService grants, UserService users, ApiRouteCatalog routes) {
        this.grants = grants;
        this.users = users;
        this.routes = routes;
    }

    @BeforeEach
    void allowEverythingWithTwoExceptions() {
        List<UUID> statements = List.of(
            this.statement("allow", "request", "*", ".*", "return true;"),
            this.statement("allow", "object", "GET", ".*", "true"),
            this.statement("deny", "request", "GET", "/api/v0/acl-logs", "return true;"),
            this.statement("deny", "request", "POST", "/api/v0/groups", "return true;")
        );
        UUID caller = this.users.findForAuthentication("system").orElseThrow().id();
        DirectStatements.replace(this.grants, caller, statements);
        this.token = this.issueToken();
    }

    /// Verifies that no operation of the API can be reached through a second spelling of its address.
    ///
    /// Given: every operation that the running server offers, each with encoded letters, other spellings of the version
    /// and, where it has one, other spellings of the identifier.
    /// Expect: all are refused because of their address, not because of their empty content, so no Statement had to
    /// recognize them.
    @Tag("testcase:ACCESS-TC-0007:C-q3a6sX")
    @Test
    @DisplayName("[#688] refuses every operation whose address is written differently")
    void shouldRefuseEveryOperationWhenAddressIsWrittenDifferently() {
        // Arrange
        List<String> requests = this.routes
            .routes()
            .stream()
            .flatMap(route -> spellings(address(route)).map(address -> method(route) + " " + address))
            .toList();

        // Act
        Map<String, String> answers = this.answers(requests);

        // Assert
        assertThat(answers)
            .hasSizeGreaterThan(300)
            .allSatisfy((_, answer) -> assertThat(answer).isIn("400 security.bad-request", REFUSED_WITHOUT_ENVELOPE));
    }

    /// Verifies that a denied change is not carried out through a second spelling.
    ///
    /// Given: a Deny for creating Groups, and the same request with the plain and with an encoded address.
    /// Expect: the plain one is forbidden, the encoded one is refused with the error body of the API, and no Group
    /// exists afterwards.
    @Tag("testcase:ACCESS-TC-0008:1sNoiCPJ")
    @Test
    @DisplayName("[#688] carries out no denied change whose address is written differently")
    void shouldCreateNothingWhenDeniedAddressIsEncoded() {
        // Arrange
        String group = "{\"code\":\"hidden\",\"displayName\":\"Hidden\"}";

        // Act
        HttpResponse<String> plain = this.send("POST", "/api/v0/groups", group);
        HttpResponse<String> encoded = this.send("POST", "/api/v0/%67roups", group);
        String groups = this.send("GET", "/api/v0/groups?pageSize=100", null).body();

        // Assert
        assertThat(plain.statusCode()).isEqualTo(403);
        assertThat(encoded.statusCode()).isEqualTo(400);
        assertThat(JSON.readTree(encoded.body()).path("error").path("code").asString()).isEqualTo("BAD_REQUEST");
        assertThat(JSON.readTree(groups).path("data").isArray()).isTrue();
        assertThat(groups).doesNotContain("Hidden");
    }

    /// Verifies that asking only for the headers follows the Statements for reading.
    ///
    /// Given: a Deny for reading the ACL log, and Roles that may be read.
    /// Expect: HEAD answers like GET in both cases.
    @Tag("testcase:ACCESS-TC-0010:b_o4VRng")
    @Test
    @DisplayName("[#688] decides a request for headers like the request for the content")
    void shouldDecideHeadLikeGetWhenStatementNamesGet() {
        // Act
        Map<String, String> answers = this.answers(
            List.of("GET /api/v0/acl-logs", "HEAD /api/v0/acl-logs", "GET /api/v0/roles", "HEAD /api/v0/roles")
        );

        // Assert
        assertThat(answers.get("GET /api/v0/acl-logs")).startsWith("403");
        assertThat(answers.get("HEAD /api/v0/acl-logs")).startsWith("403");
        assertThat(answers.get("GET /api/v0/roles")).startsWith("200");
        assertThat(answers.get("HEAD /api/v0/roles")).startsWith("200");
    }

    /// Verifies that addresses which only resolve to an operation, or hide a separator, are refused as well.
    ///
    /// Given: dot segments, empty segments, path parameters and encoded separators around an operation.
    /// Expect: all are refused as a bad request.
    @Tag("testcase:ACCESS-TC-0007:C-q3a6sX")
    @Test
    @DisplayName("[#688] refuses addresses that only resolve to an operation")
    void shouldRefuseWhenAddressMustBeResolved() {
        // Act
        Map<String, String> answers = this.answers(
            List.of(
                "GET /api/v0/./roles",
                "GET /api/v0/users/../roles",
                "GET /api/v0//roles",
                "GET /api/v0/roles;a=b",
                "GET /api/v0/roles%3Ba=b",
                "GET /api/v0%2Froles",
                "GET /api/v0%5Croles",
                "GET /api/v0/%2E/roles",
                "GET /api/v0/%2572oles"
            )
        );

        // Assert
        assertThat(answers)
            .hasSize(9)
            .allSatisfy((_, answer) -> assertThat(answer).startsWith("400"));
    }

    /// Verifies that an encoded query still works, because only the path names the operation.
    ///
    /// Given: a filter with encoded spaces and quotation marks on a list that may be read.
    /// Expect: the list is returned.
    @Tag("testcase:ACCESS-TC-0009:k-v6PY5d")
    @Test
    @DisplayName("[#688] accepts encoded text in a query")
    void shouldAcceptEncodedQueryWhenPathIsPlain() {
        // Act
        HttpResponse<String> response = this.send(
            "GET",
            "/api/v0/roles?filterBy=object.code%20%3D%3D%20%22system-operator%22",
            null
        );

        // Assert
        assertThat(response.statusCode()).isEqualTo(200);
    }

    /// Verifies that the playground knows the same spellings as the server.
    ///
    /// Given: an operation in its plain form, with a name in braces for the identifier, and with an encoded letter.
    /// Expect: the first two are found and the last one is not, because the server would refuse it.
    @Tag("testcase:ACCESS-TC-0061:VLyE3tVT")
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @DisplayName("[#688] finds an operation only in a spelling that the server accepts")
    void shouldFindOperationOnlyWhenAddressIsAccepted() {
        assertThat(this.routes.find("GET", "/api/v0/roles/" + ID)).isPresent();
        assertThat(this.routes.find("GET", "/api/v0/roles/{roleId}")).isPresent();
        assertThat(this.routes.find("GET", "/api/v0/%72oles")).isEmpty();
    }

    private static String method(ApiRoute route) {
        return route.method().equals("*") ? "GET" : route.method();
    }

    private static String address(ApiRoute route) {
        return route.path().replaceAll("\\{\\w+Id}", ID).replaceAll("\\{\\w+}", "user");
    }

    private static Stream<String> spellings(String address) {
        String last = address.substring(address.length() - 1);
        String encoded = "%" + Integer.toHexString(last.charAt(0));
        return Stream.of(
            address.substring(0, address.length() - 1) + encoded,
            address.replace("/api/", "/%61pi/"),
            address.replace("/v0/", "/%760/"),
            address.replace("/v0/", "/v00/"),
            address.replace("/v0/", "/v0.0/"),
            address.replace("/v0/", "/vv0/"),
            address.replace("/v0/", "/version-0/"),
            address.replace(ID, ID.toUpperCase()),
            address.replace(ID, ID.substring(1)),
            address.replace(ID, "%20" + ID)
        ).filter(spelling -> !spelling.equals(address));
    }

    private UUID statement(String effect, String scope, String method, String path, String policy) {
        StatementTarget target = new StatementTarget(new StatementApiTarget(method, path));
        return this.api()
            .statements()
            .create(new CreateStatementRequest(effect + "-" + UUID.randomUUID(), null, effect, scope, target, policy));
    }

    /// Returns the status and, where the API answers with its own envelope, the message code.
    private Map<String, String> answers(List<String> requests) {
        return requests
            .stream()
            .distinct()
            .collect(
                Collectors.toMap(Function.identity(), request -> {
                    int separator = request.indexOf(' ');
                    String method = request.substring(0, separator);
                    HttpResponse<String> response = this.send(method, request.substring(separator + 1), null);
                    return response.statusCode() + " " + messageCode(response);
                })
            );
    }

    private HttpResponse<String> send(String method, String address, @Nullable String json) {
        HttpRequest.Builder request = HttpRequest.newBuilder(this.uri(address))
            .header("Authorization", "Bearer " + this.token)
            .header("Content-Type", "application/json");
        return exchange(request.method(method, HttpRequest.BodyPublishers.ofString(json == null ? "" : json)).build());
    }

    private static String messageCode(HttpResponse<String> response) {
        boolean json = response.headers().firstValue("Content-Type").orElse("").startsWith("application/json");
        return json && !response.body().isEmpty()
            ? JSON.readTree(response.body()).path("message").path("code").asString("")
            : "";
    }

    private String issueToken() {
        byte[] client = "browser:integration-secret".getBytes(StandardCharsets.UTF_8);
        HttpRequest request = HttpRequest.newBuilder(this.uri("/oauth2/token"))
            .header("Authorization", "Basic " + Base64.getEncoder().encodeToString(client))
            .header("Content-Type", "application/x-www-form-urlencoded")
            .POST(HttpRequest.BodyPublishers.ofString("grant_type=client_credentials"))
            .build();
        return JSON.readTree(exchange(request).body()).path("access_token").asString();
    }

    private URI uri(String address) {
        return URI.create("http://localhost:" + this.port() + address);
    }

    private static HttpResponse<String> exchange(HttpRequest request) {
        try {
            return HTTP.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }
}
