package io.taskmigo.migration.configuration;

import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.statement.StatementTargetPathMatcher;
import io.taskmigo.query.QuerySchemaView;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

/// Supplies migration-time target metadata needed to validate managed Object Statements.
@Configuration(proxyBeanMethods = false)
class AuthorizationObjectSchemaConfiguration {

    private static final String COMMENT_PATH = "/api/v0/ticket-comments/{commentId}";

    @Bean
    @Primary
    ObjectAuthorizationTargetResolver objectAuthorizationTargetResolver(List<QuerySchemaView> schemas) {
        List<Route> routes = schemas
            .stream()
            .flatMap(schema -> routes(schema).stream())
            .toList();
        return (method, pathMatcher) ->
            routes
                .stream()
                .filter(route -> route.matches(method, pathMatcher))
                .map(Route::schema)
                .distinct()
                .toList();
    }

    private static List<Route> routes(QuerySchemaView schema) {
        return switch (schema.operation()) {
            case "identity.users.list" -> List.of(new Route("GET", "/api/v0/users", schema));
            case "identity.users.read" -> List.of(new Route("GET", "/api/v0/users/{userId}", schema));
            case "identity.users.effective-statements" -> List.of(
                new Route("GET", "/api/v0/users/{userId}/effective-statements", schema)
            );
            case "identity.users.update" -> List.of(new Route("PATCH", "/api/v0/users/{userId}", schema));
            case "identity.users.password" -> List.of(new Route("POST", "/api/v0/users/{userId}/password", schema));
            case "identity.users.managing-organization" -> List.of(
                new Route("PUT", "/api/v0/users/{userId}/managing-organization", schema)
            );
            case "identity.users.delete" -> List.of(new Route("DELETE", "/api/v0/users/{userId}", schema));
            case "identity.users.grants.list" -> List.of(new Route("GET", "/api/v0/grants/users", schema));
            case "identity.users.grants.read" -> List.of(new Route("GET", "/api/v0/grants/users/{userId}", schema));
            case "identity.users.grants.update" -> List.of(new Route("PATCH", "/api/v0/grants/users/{userId}", schema));
            case "identity.users.people.list" -> List.of(
                new Route("GET", "/api/v0/organization-people", schema),
                new Route("GET", "/api/v0/project-members", schema)
            );
            case "identity.users.people.read" -> List.of(
                new Route("GET", "/api/v0/organization-people/{userId}", schema),
                new Route("GET", "/api/v0/project-members/{userId}", schema)
            );
            case "identity.users.people.lookup" -> List.of(
                new Route("GET", "/api/v0/organization-people-lookup", schema),
                new Route("GET", "/api/v0/project-members-lookup", schema)
            );
            case "identity.users.people.change" -> Stream.of(
                "/api/v0/organization-people/{userId}/memberships",
                "/api/v0/organization-people/{userId}/engagements",
                "/api/v0/project-members/{userId}/memberships",
                "/api/v0/project-members/{userId}/representations"
            )
                .flatMap(records ->
                    Stream.of(
                        new Route("POST", records, schema),
                        new Route("PATCH", records + "/{recordId}", schema),
                        new Route("DELETE", records + "/{recordId}", schema)
                    )
                )
                .toList();
            case "tickets.list" -> List.of(new Route("GET", "/api/v0/tickets", schema));
            case "tickets.read" -> List.of(new Route("GET", "/api/v0/tickets/{ticketId}", schema));
            case "tickets.history" -> List.of(new Route("GET", "/api/v0/tickets/{ticketId}/history", schema));
            case "tickets.update" -> List.of(new Route("PATCH", "/api/v0/tickets/{ticketId}", schema));
            case "tickets.comments.update" -> List.of(new Route("PATCH", COMMENT_PATH, schema));
            case "tickets.comments.delete" -> List.of(new Route("DELETE", COMMENT_PATH, schema));
            case "tickets.comments.restore" -> List.of(new Route("POST", COMMENT_PATH + "/restore", schema));
            case "identity.groups.list" -> List.of(new Route("GET", "/api/v0/groups", schema));
            case "identity.groups.read" -> List.of(new Route("GET", "/api/v0/groups/{groupId}", schema));
            case "identity.groups.update" -> List.of(new Route("PATCH", "/api/v0/groups/{groupId}", schema));
            case "identity.groups.delete" -> List.of(new Route("DELETE", "/api/v0/groups/{groupId}", schema));
            case "access-control.roles.list" -> List.of(new Route("GET", "/api/v0/roles", schema));
            case "access-control.roles.read" -> List.of(new Route("GET", "/api/v0/roles/{roleId}", schema));
            case "access-control.roles.update" -> List.of(new Route("PATCH", "/api/v0/roles/{roleId}", schema));
            case "access-control.roles.delete" -> List.of(new Route("DELETE", "/api/v0/roles/{roleId}", schema));
            case "access-control.statements.list" -> List.of(new Route("GET", "/api/v0/statements", schema));
            default -> List.of();
        };
    }

    private record Route(String method, String path, QuerySchemaView schema) {
        private boolean matches(String statementMethod, StatementTargetPathMatcher pathMatcher) {
            return (
                ("*".equals(statementMethod) || this.method.equals(statementMethod)) && pathMatcher.matches(this.path)
            );
        }
    }
}
