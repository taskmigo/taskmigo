package io.taskmigo.migration.installation;

import io.taskmigo.ticket.field.application.api.TicketFieldType;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/// Describes one complete desired installation state independently from transport and persistence frameworks.
public record InstallationPlan(
    List<User> users,
    List<Role> roles,
    List<Statement> statements,
    List<Group> groups,
    Map<String, OAuthClient> clients,
    List<TicketField> ticketFields,
    List<TicketType> ticketTypes,
    List<Ticket> tickets
) {
    public InstallationPlan {
        users = List.copyOf(users);
        roles = List.copyOf(roles);
        statements = List.copyOf(statements);
        groups = List.copyOf(groups);
        clients = Map.copyOf(clients);
        ticketFields = List.copyOf(ticketFields);
        ticketTypes = List.copyOf(ticketTypes);
        tickets = List.copyOf(tickets);
        if (tickets.size() > 1) {
            throw new IllegalArgumentException("At most one example Ticket is supported");
        }
    }

    /// Describes a managed-only plan without first-install Ticket data.
    public InstallationPlan(
        List<User> users,
        List<Role> roles,
        List<Statement> statements,
        List<Group> groups,
        Map<String, OAuthClient> clients
    ) {
        this(users, roles, statements, groups, clients, List.of(), List.of(), List.of());
    }

    /// Defines a shared field to register on first installation.
    public record TicketField(String key, String label, TicketFieldType type) {}

    /// References a registered field by key in a Type's initial template.
    public record TicketFieldReference(
        String key,
        @Nullable String label,
        boolean required,
        Map<String, Object> constraints
    ) {
        public TicketFieldReference(
            String key,
            @Nullable String label,
            boolean required,
            @Nullable Map<String, Object> constraints
        ) {
            this.key = key;
            this.label = label;
            this.required = required;
            this.constraints = constraints == null ? Map.of() : Map.copyOf(constraints);
        }
    }

    /// Defines a Type and its initial active template on first installation.
    public record TicketType(String key, String name, List<TicketFieldReference> fields) {
        public TicketType {
            fields = values(fields);
        }
    }

    /// Defines an optional example Ticket and its custom field values.
    public record Ticket(String type, String title, String status, Map<String, Object> customFields) {
        public Ticket {
            customFields = Map.copyOf(customFields);
        }
    }

    /// Defines one managed Identity User.
    public record User(
        String username,
        @Nullable String password,
        List<String> emails,
        String firstName,
        String lastName,
        List<String> roles,
        List<String> groups,
        Boolean absent
    ) {
        public User {
            absent = defaultAbsent(absent);
            emails = values(emails);
            roles = values(roles);
            groups = values(groups);
        }
    }

    /// Defines one managed Access Control Role.
    public record Role(
        String code,
        String displayName,
        @Nullable String description,
        List<String> statements,
        Boolean absent
    ) {
        public Role {
            absent = defaultAbsent(absent);
            statements = values(statements);
        }
    }

    /// Defines one managed Access Control Statement.
    public record Statement(
        String code,
        @Nullable String description,
        String effect,
        String scope,
        Target target,
        String policy,
        Boolean absent
    ) {
        public Statement {
            absent = defaultAbsent(absent);
        }
    }

    /// Defines one managed Statement target.
    public record Target(Api api) {}

    /// Defines one managed API target.
    public record Api(String method, String path) {}

    /// Defines one managed Identity Group.
    public record Group(
        String code,
        String displayName,
        @Nullable String description,
        List<String> roles,
        Boolean absent
    ) {
        public Group {
            absent = defaultAbsent(absent);
            roles = values(roles);
        }
    }

    /// Defines one managed OAuth client using framework-neutral configuration values.
    public record OAuthClient(
        String clientId,
        String rawSecret,
        String clientName,
        Set<String> clientAuthenticationMethods,
        Set<String> authorizationGrantTypes,
        Set<String> redirectUris,
        Set<String> postLogoutRedirectUris,
        Set<String> scopes,
        boolean requireProofKey,
        boolean requireAuthorizationConsent,
        @Nullable String jwkSetUri,
        @Nullable String tokenEndpointAuthenticationSigningAlgorithm,
        Duration authorizationCodeTimeToLive,
        Duration accessTokenTimeToLive,
        String accessTokenFormat,
        Duration deviceCodeTimeToLive,
        boolean reuseRefreshTokens,
        Duration refreshTokenTimeToLive,
        String idTokenSignatureAlgorithm
    ) {
        public OAuthClient {
            clientAuthenticationMethods = Set.copyOf(clientAuthenticationMethods);
            authorizationGrantTypes = Set.copyOf(authorizationGrantTypes);
            redirectUris = Set.copyOf(redirectUris);
            postLogoutRedirectUris = Set.copyOf(postLogoutRedirectUris);
            scopes = Set.copyOf(scopes);
        }
    }

    private static boolean defaultAbsent(@Nullable Boolean absent) {
        return Boolean.TRUE.equals(absent);
    }

    private static <T> List<T> values(@Nullable List<T> values) {
        return values == null ? List.of() : List.copyOf(values);
    }
}
