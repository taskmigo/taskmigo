package io.taskmigo.web.api.v0.testing;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Collection;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.NullMarked;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StreamUtils;
import org.springframework.web.client.RestClient;

/// Provides authenticated, typed access to Taskmigo's v0 HTTP APIs for integration tests.
///
/// The client obtains a client-credentials token during construction. HTTP failures intentionally propagate from
/// [RestClient] so callers can assert the API error contract.
@NullMarked
public final class TaskmigoApiClient {

    private final RestClient client;
    private final Roles roles;
    private final Groups groups;
    private final Users users;
    private final Statements statements;

    /// Authenticates a test client against a running Taskmigo server.
    ///
    /// @param baseUri the server URI, including its random test port
    /// @param credentials the OAuth client credentials configured for the test server
    public TaskmigoApiClient(URI baseUri, ClientCredentials credentials) {
        String token = Objects.requireNonNull(
            RestClient.builder()
                .baseUrl(baseUri.toString())
                .build()
                .post()
                .uri("/oauth2/token")
                .headers(headers -> headers.setBasicAuth(credentials.clientId(), credentials.clientSecret()))
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body("grant_type=client_credentials")
                .retrieve()
                .body(TokenResponse.class)
        ).access_token();
        this.client = RestClient.builder()
            .baseUrl(baseUri.toString())
            .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + token)
            .build();
        this.roles = new Roles();
        this.groups = new Groups();
        this.users = new Users();
        this.statements = new Statements();
    }

    /// Returns the typed client for Role creation.
    public Roles roles() {
        return this.roles;
    }

    /// Returns the typed client for Group creation.
    public Groups groups() {
        return this.groups;
    }

    /// Returns the typed client for User creation.
    public Users users() {
        return this.users;
    }

    /// Returns the typed client for Statement management.
    public Statements statements() {
        return this.statements;
    }

    /// Sends an authenticated GET request for API assertions not yet covered by a typed endpoint client.
    ///
    /// @param path the absolute API path and optional query string
    /// @return the response body
    public String get(String path) {
        return Objects.requireNonNull(this.client.get().uri(path).retrieve().body(String.class));
    }

    /// Returns the HTTP status for an authenticated GET request.
    public int getStatus(String path) {
        return Objects.requireNonNull(
            this.client
                .get()
                .uri(path)
                .exchange((request, response) -> response.getStatusCode().value())
        );
    }

    /// Returns the HTTP status for an authenticated GET request with an explicit accepted media type.
    ///
    /// @param path the absolute API path and optional query string
    /// @param accept the response media type accepted by the caller
    /// @return the HTTP status code
    public int getStatus(String path, MediaType accept) {
        return Objects.requireNonNull(
            this.client
                .get()
                .uri(path)
                .accept(accept)
                .exchange((request, response) -> response.getStatusCode().value())
        );
    }

    /// Returns the HTTP status for an authenticated POST request with an explicit request media type.
    ///
    /// @param path the absolute API path
    /// @param contentType the media type describing the request body
    /// @param body the raw request body
    /// @return the HTTP status code
    public int postStatus(String path, MediaType contentType, String body) {
        return Objects.requireNonNull(
            this.client
                .post()
                .uri(path)
                .contentType(contentType)
                .body(body)
                .exchange((request, response) -> response.getStatusCode().value())
        );
    }

    /// Sends an authenticated POST request with caller-supplied JSON.
    ///
    /// Typed request records intentionally model valid inputs. This helper lets HTTP integration tests exercise
    /// malformed-but-valid JSON against the production transport validation boundary.
    ///
    /// @param path the absolute API path
    /// @param json the raw JSON request body
    public void postJson(String path, String json) {
        this.client.post().uri(path).contentType(MediaType.APPLICATION_JSON).body(json).retrieve().toBodilessEntity();
    }

    /// Returns the response body from an authenticated JSON POST.
    public String postJsonResponse(String path, String json) {
        return Objects.requireNonNull(
            this.client
                .post()
                .uri(path)
                .contentType(MediaType.APPLICATION_JSON)
                .body(json)
                .retrieve()
                .body(String.class)
        );
    }

    /// Sends an authenticated PATCH request with caller-supplied JSON.
    ///
    /// Typed request records intentionally model valid inputs. This helper lets HTTP integration tests exercise
    /// malformed-but-valid JSON against the production transport validation boundary.
    ///
    /// @param path the absolute API path
    /// @param json the raw JSON request body
    public void patchJson(String path, String json) {
        this.client.patch().uri(path).contentType(MediaType.APPLICATION_JSON).body(json).retrieve().toBodilessEntity();
    }

    /// Sends an authenticated request with extra headers and returns the whole response, whatever its status.
    ///
    /// @param json the raw JSON request body, or null for none
    public ResponseEntity<String> send(
        HttpMethod method,
        String path,
        Map<String, String> headers,
        @Nullable String json
    ) {
        RestClient.RequestBodySpec request = this.client
            .method(method)
            .uri(path)
            .headers(all -> headers.forEach(all::set));
        if (json != null) {
            request.contentType(MediaType.APPLICATION_JSON).body(json);
        }
        return Objects.requireNonNull(
            request.exchange((_, response) ->
                ResponseEntity.status(response.getStatusCode())
                    .headers(response.getHeaders())
                    .body(StreamUtils.copyToString(response.getBody(), StandardCharsets.UTF_8))
            )
        );
    }

    private UUID create(String path, Object request) {
        return Objects.requireNonNull(
            this.client
                .post()
                .uri(path)
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(CreatedResponse.class)
        )
            .data()
            .id();
    }

    private void patch(String path, Object request) {
        this.client
            .patch()
            .uri(path)
            .contentType(MediaType.APPLICATION_JSON)
            .body(request)
            .retrieve()
            .toBodilessEntity();
    }

    private void delete(String path) {
        this.client.delete().uri(path).retrieve().toBodilessEntity();
    }

    /// OAuth client credentials used by the integration-test server.
    public record ClientCredentials(String clientId, String clientSecret) {}

    /// Payload accepted by `POST /api/v0/roles`.
    public record CreateRoleRequest(
        String code,
        String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> roleIds
    ) {
        public CreateRoleRequest(String code, @Nullable String description, @Nullable Collection<UUID> roleIds) {
            this(code, code, description, roleIds);
        }
    }

    /// Payload accepted by `POST /api/v0/groups`.
    public record CreateGroupRequest(
        String code,
        String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> groupIds,
        @Nullable Collection<UUID> roleIds
    ) {
        public CreateGroupRequest(
            String code,
            @Nullable String description,
            @Nullable Collection<UUID> groupIds,
            @Nullable Collection<UUID> roleIds
        ) {
            this(code, code, description, groupIds, roleIds);
        }
    }

    /// Payload accepted by `POST /api/v0/users`.
    public record CreateUserRequest(
        String username,
        @Nullable Set<String> emails,
        String firstName,
        String lastName,
        @Nullable Collection<UUID> roleIds,
        @Nullable Collection<UUID> groupIds
    ) {}

    /// Payload accepted by `POST /api/v0/statements`.
    public record CreateStatementRequest(
        String code,
        @Nullable String description,
        String effect,
        String scope,
        StatementTarget target,
        String policy,
        @Nullable Map<String, ?> appliesTo
    ) {
        /// Creates a Statement that counts only in the Instance.
        public CreateStatementRequest(
            String code,
            @Nullable String description,
            String effect,
            String scope,
            StatementTarget target,
            String policy
        ) {
            this(code, description, effect, scope, target, policy, null);
        }

        /// Returns the same Statement for every access scope, as rules about Tickets need that cover all Organizations.
        public CreateStatementRequest everywhere() {
            return this.applyingTo(Map.of("kind", "everywhere"));
        }

        /// Returns the same Statement for one Organization, so that it can name the Fields of that Organization.
        public CreateStatementRequest inOrganization(String organizationId) {
            return this.applyingTo(Map.of("kind", "organization", "organizationId", organizationId));
        }

        private CreateStatementRequest applyingTo(Map<String, ?> choice) {
            return new CreateStatementRequest(
                this.code,
                this.description,
                this.effect,
                this.scope,
                this.target,
                this.policy,
                choice
            );
        }
    }

    /// Payload accepted by the direct Statement-assignment PATCH APIs.
    public record ReplaceStatementsRequest(@Nullable Collection<UUID> statementIds) {}

    /// API target embedded in a Statement request.
    public record StatementTarget(@Nullable StatementApiTarget api, @Nullable StatementUiTarget ui) {
        public StatementTarget(StatementApiTarget api) {
            this(api, null);
        }

        /// A target of UI scope.
        public static StatementTarget ofUi(String resource) {
            return new StatementTarget(null, new StatementUiTarget(resource));
        }
    }

    /// UI resource pattern embedded in a Statement target.
    public record StatementUiTarget(String resource) {}

    /// HTTP method and regular-expression path embedded in a Statement target.
    public record StatementApiTarget(String method, String path) {}

    /// Creates and deletes Roles through the public HTTP API.
    public final class Roles {

        private Roles() {}

        /// Creates a Role and returns its server-assigned id.
        ///
        /// @param request the Role properties and optional direct child Roles
        /// @return the created Role id
        public UUID create(CreateRoleRequest request) {
            return TaskmigoApiClient.this.create("/api/v0/roles", request);
        }

        /// Deletes a Role through the public HTTP API.
        public void delete(UUID roleId) {
            TaskmigoApiClient.this.delete("/api/v0/roles/" + roleId);
        }

        /// Replaces the complete set of Statements directly assigned to a Role.
        public void replaceStatements(UUID roleId, Collection<UUID> statementIds) {
            TaskmigoApiClient.this.patch(
                "/api/v0/roles/" + roleId + "/statements",
                new ReplaceStatementsRequest(statementIds)
            );
        }
    }

    /// Creates and deletes Groups through the public HTTP API.
    public final class Groups {

        private Groups() {}

        /// Creates a Group and returns its server-assigned id.
        ///
        /// @param request the Group properties and optional child Groups and Roles
        /// @return the created Group id
        public UUID create(CreateGroupRequest request) {
            return TaskmigoApiClient.this.create("/api/v0/groups", request);
        }

        /// Deletes a Group through the public HTTP API.
        public void delete(UUID groupId) {
            TaskmigoApiClient.this.delete("/api/v0/groups/" + groupId);
        }
    }

    /// Creates Users through the public HTTP API.
    public final class Users {

        private Users() {}

        /// Creates a User and returns its server-assigned id.
        ///
        /// @param request the User profile and optional direct Role and Group assignments
        /// @return the created User id
        public UUID create(CreateUserRequest request) {
            return TaskmigoApiClient.this.create("/api/v0/users", request);
        }

        /// Deletes a User through the public HTTP API.
        public void delete(UUID userId) {
            TaskmigoApiClient.this.delete("/api/v0/users/" + userId);
        }
    }

    /// Manages Statements through the public HTTP API.
    public final class Statements {

        private Statements() {}

        /// Creates a Statement and returns its server-assigned id.
        public UUID create(CreateStatementRequest request) {
            return TaskmigoApiClient.this.create("/api/v0/statements", request);
        }

        /// Deletes one Statement by its server-assigned id.
        public void delete(UUID statementId) {
            TaskmigoApiClient.this.delete("/api/v0/statements/" + statementId);
        }
    }

    private record CreatedResponse(CreatedResource data) {}

    private record CreatedResource(UUID id) {}

    private record TokenResponse(String access_token) {}
}
