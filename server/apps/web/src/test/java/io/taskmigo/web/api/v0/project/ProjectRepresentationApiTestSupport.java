package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationContext;

/// Records members of the shared Project and on whose behalf they work, through the real API.
///
/// The Project is created in the Organization "first". "second" contributes to it when a test lets it join.
abstract class ProjectRepresentationApiTestSupport extends ProjectSharingApiTestSupport {

    protected static final LocalDate TODAY = LocalDate.now(ZoneOffset.UTC);

    ProjectRepresentationApiTestSupport(ApplicationContext context) {
        super(context);
    }

    protected static LocalDate day(int offset) {
        return TODAY.plusDays(offset);
    }

    protected static Map<String, Object> days(LocalDate start, @Nullable LocalDate end) {
        Map<String, Object> days = new LinkedHashMap<>();
        days.put("startDate", start.toString());
        if (end != null) {
            days.put("endDate", end.toString());
        }
        return days;
    }

    /// Creates a person with a membership of the shared Project.
    protected final UUID projectMember(LocalDate start, @Nullable LocalDate end) {
        UUID person = this.person();
        ok(this.addMembership(person, start, end));
        return person;
    }

    protected final Answer addMembership(UUID person, LocalDate start, @Nullable LocalDate end) {
        return this.call(
            this.shared.administrator(),
            "POST",
            this.shared.at("project-members/" + person + "/memberships"),
            days(start, end)
        );
    }

    protected final Answer changeMembership(
        UUID by,
        UUID person,
        UUID record,
        LocalDate start,
        @Nullable LocalDate end
    ) {
        Map<String, Object> body = days(start, end);
        body.put("version", this.version("organization_affiliations", record));
        return this.call(by, "PATCH", this.shared.at("project-members/" + person + "/memberships/" + record), body);
    }

    protected final Answer removeMembership(UUID person, UUID record) {
        return this.call(
            this.shared.administrator(),
            "DELETE",
            this.shared.at("project-members/" + person + "/memberships/" + record),
            null
        );
    }

    protected final Answer represent(UUID person, UUID organization, LocalDate start, @Nullable LocalDate end) {
        return this.represent(this.shared.administrator(), this.shared, person, organization, start, end);
    }

    protected final Answer represent(
        UUID by,
        Place place,
        UUID person,
        UUID organization,
        LocalDate start,
        @Nullable LocalDate end
    ) {
        Map<String, Object> body = days(start, end);
        body.put("organizationId", organization);
        return this.call(by, "POST", place.at("project-members/" + person + "/representations"), body);
    }

    protected final Answer changeRepresentation(UUID person, UUID record, LocalDate start, @Nullable LocalDate end) {
        return this.changeRepresentation(person, record, start, end, this.version("project_representations", record));
    }

    protected final Answer changeRepresentation(
        UUID person,
        UUID record,
        LocalDate start,
        @Nullable LocalDate end,
        long version
    ) {
        Map<String, Object> body = days(start, end);
        body.put("version", version);
        return this.call(
            this.shared.administrator(),
            "PATCH",
            this.shared.at("project-members/" + person + "/representations/" + record),
            body
        );
    }

    protected final Answer removeRepresentation(UUID person, UUID record) {
        return this.call(
            this.shared.administrator(),
            "DELETE",
            this.shared.at("project-members/" + person + "/representations/" + record),
            null
        );
    }

    protected final Answer readMember(UUID person) {
        return this.get(this.shared.administrator(), this.shared.at("project-members/" + person));
    }

    protected final long version(String table, UUID id) {
        Long version = this.jdbc.queryForObject(
            table.equals("project_representations")
                ? "select version from project_representations where id = ?"
                : "select version from organization_affiliations where id = ?",
            Long.class,
            id
        );
        return version == null ? 0 : version;
    }

    /// Puts a person into a state in which nothing can be recorded about them.
    protected final void makeUnavailable(UUID person, String state) {
        if (state.equals("SUSPENDED") || state.equals("DISABLED")) {
            this.jdbc.update("update users set status = ? where id = ?", state, person);
            return;
        }
        this.jdbc.update(
            """
            insert into application_configuration (configuration_key, configuration_value)
            values ('retention.user', ?)
            on conflict (configuration_key)
            do update set configuration_value = excluded.configuration_value
            """,
            state.equals("RETAINED") ? "P30D" : "P0D"
        );
        ok(this.call(this.operator, "DELETE", "/api/v0/users/" + person, null));
        this.jdbc.update("delete from application_configuration where configuration_key = 'retention.user'");
        assertThat(this.jdbc.queryForObject("select status from users where id = ?", String.class, person)).isEqualTo(
            state
        );
    }

    /// Returns the stored representations of a person as "key start end", with "-" for no end.
    protected final List<String> representations(UUID person) {
        return this.jdbc
            .queryForList(
                """
                select o.organization_key || ' ' || r.start_date || ' ' || coalesce(r.end_date::text, '-')
                from project_representations r join organizations o on o.id = r.organization_id
                where r.user_id = ?
                order by o.organization_key, r.start_date
                """,
                String.class,
                person
            )
            .stream()
            .map(Objects::requireNonNull)
            .toList();
    }

    protected static String stored(String key, LocalDate start, @Nullable LocalDate end) {
        return key + " " + start + " " + (end == null ? "-" : end);
    }

    /// Returns every membership and representation and the history, to prove that a refused request changed nothing.
    protected final List<@Nullable String> everything() {
        return this.jdbc.queryForList(
            """
            select 'membership ' || t::text from organization_affiliations t
            union all select 'representation ' || t::text from project_representations t
            union all select 'history ' || t::text from audit_logs t
            order by 1
            """,
            String.class
        );
    }

    /// Returns the changes of representations in the history of a person.
    protected final List<String> representationHistory(UUID person) {
        return this.jdbc
            .queryForList(
                """
                select changes_json from audit_logs
                where entity_type = 'user' and entity_id = ? and changes_json like '%representation.%'
                """,
                String.class,
                person.toString()
            )
            .stream()
            .map(Objects::requireNonNull)
            .toList();
    }

    protected static Answer ok(Answer answer) {
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        return answer;
    }

    protected static void status(Answer answer, int expected) {
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(expected);
    }
}
