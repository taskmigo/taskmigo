package io.taskmigo.authorization.provisioning.application.service;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import java.util.List;
import java.util.stream.Stream;

/// Defines the managed Role of the administrators of an Organization or a Project.
///
/// Its Statements belong to the access scope itself, so they give nothing anywhere else. Each access scope has its own
/// copy, which every migration restores.
record ScopeAdministratorTemplate(AccessScope.Type type, String code, String displayName, String description) {
    private static final String EVERY_METHOD = "*";
    private static final String EVERY_API = "/api/v0/.*";
    private static final String ALWAYS = "return true;";
    private static final String EVERY_OBJECT = "true";

    /// The same limits as those of the Administrator Role in the Instance, which the migration application defines.
    private static final String DELEGATION = """
    return !change.reachesOtherScopes
        && !change.expandsDelegation
        && !confersAccessTo("*", "/api/v0/acl-logs")
        && !confersAccessTo("*", "/api/v0/acl-logs/{requestId}")
        && !confersAccessTo("*", "/api/v0/acl-logs/{requestId}/statements")
        && !confersAccessTo("*", "/api/v0/statement-playground/{operation}");
    """;

    static ScopeAdministratorTemplate of(AccessScope.Type type) {
        return switch (type) {
            case ORGANIZATION -> new ScopeAdministratorTemplate(
                type,
                "organization-administrator",
                "Organization Administrator",
                "Administrative access to this Organization, but not to its Projects."
            );
            case PROJECT -> new ScopeAdministratorTemplate(
                type,
                "project-administrator",
                "Project Administrator",
                "Administrative access to this Project."
            );
            case INSTANCE -> throw new IllegalArgumentException("The migration installs the Roles of the Instance");
        };
    }

    List<StatementDefinition> statements() {
        return Stream.concat(this.ofEveryScope().stream(), this.ofItsType().stream()).toList();
    }

    /// What may be recorded about people differs: an Organization has memberships and engagements, a Project has
    /// members.
    private List<StatementDefinition> ofItsType() {
        if (this.type == AccessScope.Type.PROJECT) {
            return this.ofProject();
        }
        return List.of(
            this.change(
                "membership_add",
                "POST",
                "/api/v0/organization-people/[^/]+/memberships",
                "Allows adding memberships here."
            ),
            this.change(
                "membership_update",
                "PATCH",
                "/api/v0/organization-people/[^/]+/memberships/[^/]+",
                "Allows changing memberships here."
            ),
            this.change(
                "membership_delete",
                "DELETE",
                "/api/v0/organization-people/[^/]+/memberships/[^/]+",
                "Allows removing memberships here."
            ),
            this.change(
                "engagement_add",
                "POST",
                "/api/v0/organization-people/[^/]+/engagements",
                "Allows adding engagements here."
            ),
            this.change(
                "engagement_update",
                "PATCH",
                "/api/v0/organization-people/[^/]+/engagements/[^/]+",
                "Allows changing engagements here."
            ),
            this.change(
                "engagement_delete",
                "DELETE",
                "/api/v0/organization-people/[^/]+/engagements/[^/]+",
                "Allows removing engagements here."
            )
        );
    }

    private List<StatementDefinition> ofProject() {
        return List.of(
            this.change(
                "member_add",
                "POST",
                "/api/v0/project-members/[^/]+/memberships",
                "Allows adding members here."
            ),
            this.change(
                "member_update",
                "PATCH",
                "/api/v0/project-members/[^/]+/memberships/[^/]+",
                "Allows changing memberships here."
            ),
            this.change(
                "member_delete",
                "DELETE",
                "/api/v0/project-members/[^/]+/memberships/[^/]+",
                "Allows removing memberships here."
            ),
            this.change(
                "representation_add",
                "POST",
                "/api/v0/project-members/[^/]+/representations",
                "Allows adding representations here."
            ),
            this.change(
                "representation_update",
                "PATCH",
                "/api/v0/project-members/[^/]+/representations/[^/]+",
                "Allows changing representations here."
            ),
            this.change(
                "representation_delete",
                "DELETE",
                "/api/v0/project-members/[^/]+/representations/[^/]+",
                "Allows removing representations here."
            )
        );
    }

    private List<StatementDefinition> ofEveryScope() {
        return List.of(
            this.request("request_all", Effect.ALLOW, EVERY_API, "Allows calling every versioned API here."),
            this.object(
                "object_all",
                Effect.ALLOW,
                "GET",
                EVERY_API,
                EVERY_OBJECT,
                "Allows reading every object here."
            ),
            this.change("ticket_update", "PATCH", "/api/v0/tickets/.*", "Allows changing Tickets here."),
            this.object(
                "deny_ticket_history",
                Effect.DENY,
                "GET",
                "/api/v0/tickets/[^/]+/history",
                "object.createdBy != principal.id",
                "Keeps the history of a Ticket to System Operators and its creator."
            ),
            this.change("group_update", "PATCH", "/api/v0/groups/[^/]+", "Allows changing Groups here."),
            this.change("group_delete", "DELETE", "/api/v0/groups/[^/]+", "Allows deleting Groups here."),
            this.change("role_update", "PATCH", "/api/v0/roles/[^/]+", "Allows changing Roles here."),
            this.change("role_delete", "DELETE", "/api/v0/roles/[^/]+", "Allows deleting Roles here."),
            this.change(
                "grants_update",
                "PATCH",
                "/api/v0/grants/users/[^/]+",
                "Allows changing what Users have here."
            ),
            this.object(
                "grants_deny_self",
                Effect.DENY,
                "PATCH",
                "/api/v0/grants/users/[^/]+",
                "object.id == principal.id",
                "Prevents administrators from changing what they have themselves."
            ),
            this.request(
                "deny_acl_log",
                Effect.DENY,
                "/api/v0/acl-logs(/.*)?",
                "Keeps the ACL log to System Operators."
            ),
            this.request(
                "deny_statement_playground",
                Effect.DENY,
                "/api/v0/statement-playground(/.*)?",
                "Keeps the Statement playground to System Operators."
            ),
            this.statement(
                "delegation",
                Effect.ALLOW,
                Scope.DELEGATION,
                EVERY_METHOD,
                EVERY_API,
                DELEGATION,
                "Allows giving access here, except what is kept for System Operators and more delegation than one has."
            ),
            // The ACL log and the Statement playground are screens of the Instance only, so nothing here shows them.
            this.ui("ui_all", Effect.ALLOW, "*", "Shows every part of the interface here.")
        );
    }

    private StatementDefinition change(String name, String method, String path, String description) {
        return this.object(name + "_object_allow", Effect.ALLOW, method, path, EVERY_OBJECT, description);
    }

    private StatementDefinition ui(String name, Effect effect, String resource, String description) {
        return new StatementDefinition(
            this.statementCode(name),
            description,
            effect,
            Scope.UI,
            null,
            null,
            ALWAYS,
            null,
            resource
        );
    }

    private StatementDefinition request(String name, Effect effect, String path, String description) {
        return this.statement(name, effect, Scope.REQUEST, EVERY_METHOD, path, ALWAYS, description);
    }

    private StatementDefinition object(
        String name,
        Effect effect,
        String method,
        String path,
        String policy,
        String description
    ) {
        return this.statement(name, effect, Scope.OBJECT, method, path, policy, description);
    }

    private StatementDefinition statement(
        String name,
        Effect effect,
        Scope scope,
        String method,
        String path,
        String policy,
        String description
    ) {
        return new StatementDefinition(this.statementCode(name), description, effect, scope, method, path, policy);
    }

    private String statementCode(String name) {
        return this.code.replace('-', '_') + "_" + name;
    }
}
