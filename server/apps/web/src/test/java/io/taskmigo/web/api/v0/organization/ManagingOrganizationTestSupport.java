package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationContext;
import tools.jackson.databind.JsonNode;

/// Sets the managing Organization of accounts and reads what the change left behind.
abstract class ManagingOrganizationTestSupport extends OrganizationPeopleTestSupport {

    ManagingOrganizationTestSupport(ApplicationContext context) {
        super(context);
    }

    static String managingOrganization(UUID person) {
        return "/api/v0/users/" + person + "/managing-organization";
    }

    static Map<String, @Nullable Object> change(@Nullable Object organization, @Nullable Object expected) {
        Map<String, @Nullable Object> body = new LinkedHashMap<>();
        body.put("organizationId", organization);
        body.put("expectedOrganizationId", expected);
        return body;
    }

    final Answer set(UUID by, UUID person, @Nullable Object organization, @Nullable Object expected) {
        return this.call(by, "PUT", managingOrganization(person), change(organization, expected));
    }

    /// Makes an Organization responsible for an account that the Instance manages.
    final void manage(UUID person, Place organization) {
        Answer answer = this.set(this.operator, person, organization.id(), null);
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
    }

    final @Nullable UUID managedBy(UUID person) {
        return this.jdbc.queryForObject(
            "select managing_organization_id from users where id = ?",
            UUID.class,
            person
        );
    }

    final Answer user(UUID by, UUID person) {
        return this.get(by, "/api/v0/users/" + person);
    }

    final void archive(Place organization) {
        Answer answer = this.call(
            this.operator,
            "POST",
            "/api/v0/organizations/" + organization.id() + "/archive",
            null
        );
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
    }

    /// Returns the history entries about who manages an account.
    final List<String> managementHistory(UUID person) {
        return this.jdbc.query(
            "select actor_id, operation, changes_json from audit_logs where entity_type = 'user' and entity_id = ? and changes_json like '%managingOrganizationId%' order by occurred_at, id",
            (row, number) ->
                row.getString("actor_id") + " " + row.getString("operation") + " " + row.getString("changes_json"),
            person.toString()
        );
    }

    /// Gives a person these Roles of the Instance in addition to those they were registered with.
    final void giveInstanceRoles(UUID person, UUID... roleIds) {
        assertThat(
            this.call(this.operator, "PATCH", "/api/v0/users/" + person, Map.of("roleIds", roleIds)).status()
        ).isEqualTo(200);
    }

    static long total(Answer answer) {
        return answer.json().path("meta").path("pagination").path("offset").path("totalItems").asLong();
    }

    static JsonNode item(Answer answer, UUID person) {
        return answer
            .data()
            .valueStream()
            .filter(item -> item.path("userId").asString().equals(person.toString()))
            .findFirst()
            .orElseThrow();
    }
}
