package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationContext;
import tools.jackson.databind.JsonNode;

/// Asks the operations about the people of an Organization and reads what they stored.
abstract class OrganizationPeopleTestSupport extends AccessScopeTestSupport {

    static final String MEMBERSHIPS = "memberships";
    static final String ENGAGEMENTS = "engagements";
    static final String PEOPLE = "/api/v0/organization-people";

    OrganizationPeopleTestSupport(ApplicationContext context) {
        super(context);
    }

    static LocalDate today() {
        return LocalDate.now(ZoneOffset.UTC);
    }

    static Map<String, Object> days(Object start, @Nullable Object end) {
        return end == null
            ? Map.of("startDate", start.toString())
            : Map.of("startDate", start.toString(), "endDate", end.toString());
    }

    static Map<String, Object> days(Object start, @Nullable Object end, long version) {
        return end == null
            ? Map.of("startDate", start.toString(), "version", version)
            : Map.of("startDate", start.toString(), "endDate", end.toString(), "version", version);
    }

    static Map<String, Object> engagement(String type, Object start, @Nullable Object end) {
        return end == null
            ? Map.of("type", type, "startDate", start.toString())
            : Map.of("type", type, "startDate", start.toString(), "endDate", end.toString());
    }

    static String records(UUID person, String kind) {
        return "organization-people/" + person + "/" + kind;
    }

    static String record(UUID person, String kind, UUID record) {
        return records(person, kind) + "/" + record;
    }

    final Answer add(Place place, UUID by, UUID person, String kind, Map<String, ?> body) {
        return this.call(by, "POST", place.at(records(person, kind)), body);
    }

    final Answer change(Place place, UUID by, UUID person, String kind, UUID record, Map<String, ?> body) {
        return this.call(by, "PATCH", place.at(record(person, kind, record)), body);
    }

    final Answer remove(Place place, UUID by, UUID person, String kind, UUID record) {
        return this.call(by, "DELETE", place.at(record(person, kind, record)), null);
    }

    final Answer join(Place place, UUID person, Object start, @Nullable Object end) {
        return this.add(place, place.administrator(), person, MEMBERSHIPS, days(start, end));
    }

    final Answer engage(Place place, UUID person, String type, Object start, @Nullable Object end) {
        return this.add(place, place.administrator(), person, ENGAGEMENTS, engagement(type, start, end));
    }

    /// Adds a membership that must be accepted and returns its identity.
    final UUID joined(Place place, UUID person, Object start, @Nullable Object end) {
        return stored(this.join(place, person, start, end));
    }

    /// Adds an engagement that must be accepted and returns its identity.
    final UUID engaged(Place place, UUID person, String type, Object start, @Nullable Object end) {
        return stored(this.engage(place, person, type, start, end));
    }

    static UUID stored(Answer answer) {
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        return answer.id();
    }

    final Answer person(Place place, UUID by, UUID person) {
        return this.get(by, place.at("organization-people/" + person));
    }

    /// Returns the page of a person as its administrator reads it.
    final JsonNode page(Place place, UUID person) {
        Answer answer = this.person(place, place.administrator(), person);
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        return answer.data();
    }

    final Answer people(Place place, UUID by, String options) {
        return this.get(by, place.at("organization-people") + options);
    }

    final List<UUID> listedIds(Answer answer) {
        assertThat(answer.status()).as(answer.json().toString()).isEqualTo(200);
        return answer
            .data()
            .valueStream()
            .map(item -> UUID.fromString(item.path("userId").asString()))
            .toList();
    }

    final JsonNode listed(Place place, UUID by, UUID person) {
        return this.people(place, by, "&pageSize=100")
            .data()
            .valueStream()
            .filter(item -> item.path("userId").asString().equals(person.toString()))
            .findFirst()
            .orElseThrow();
    }

    final Answer lookup(Place place, UUID by, String username) {
        String encoded = URLEncoder.encode(username, StandardCharsets.UTF_8);
        return this.get(by, place.at("organization-people-lookup") + "&username=" + encoded);
    }

    /// Gives a person a Role of an Organization with these Statements.
    final void permit(Place place, UUID person, List<Map<String, Object>> statements) {
        UUID[] ids = statements
            .stream()
            .map(statement -> this.create(place.administrator(), place, "statements", statement))
            .toArray(UUID[]::new);
        UUID role = this.role(place, unique("clerk"), ids);
        assertThat(this.grant(this.operator, place, person, role).status()).isEqualTo(200);
    }

    /// Returns a request Statement and its object Statement for one operation.
    static List<Map<String, Object>> allow(String name, String method, String path) {
        return List.of(request(name, "allow", method, path), object(name + "_objects", "allow", method, path, "true"));
    }

    /// Puts a person into a state in which nothing can be recorded about them.
    final void makeUnavailable(UUID person, String state) {
        if (state.equals("SUSPENDED") || state.equals("DISABLED")) {
            this.jdbc.update("update users set status = ? where id = ?", state, person);
            return;
        }
        this.retainFor(state.equals("RETAINED") ? 30 : 0);
        assertThat(this.call(this.operator, "DELETE", "/api/v0/users/" + person, null).status()).isEqualTo(200);
        this.resetRetention();
        assertThat(this.jdbc.queryForObject("select status from users where id = ?", String.class, person)).isEqualTo(
            state
        );
    }

    final void retainFor(int days) {
        this.jdbc.update(
            """
            insert into application_configuration (configuration_key, configuration_value)
            values ('retention.user', ?)
            on conflict (configuration_key)
            do update set configuration_value = excluded.configuration_value
            """,
            "P" + days + "D"
        );
    }

    final void resetRetention() {
        this.jdbc.update("delete from application_configuration where configuration_key = 'retention.user'");
    }

    /// Returns every stored record, to prove what a request changed.
    final List<@Nullable String> storedRecords() {
        return this.jdbc.queryForList(
            "select concat_ws(' ', organization_id, user_id, affiliation_type, start_date, end_date, id) from organization_affiliations order by 1",
            String.class
        );
    }

    /// Returns the history entries about the records of a person.
    final List<String> history(UUID person) {
        return this.jdbc.query(
            "select actor_id, operation, changes_json from audit_logs where entity_type = 'user' and entity_id = ? and changes_json like '%affiliation.%' order by occurred_at, id",
            (row, number) ->
                row.getString("actor_id") + " " + row.getString("operation") + " " + row.getString("changes_json"),
            person.toString()
        );
    }

    /// Returns how many pairs of records of one type of a person share a day.
    final int sharedDays(UUID person) {
        return Objects.requireNonNull(
            this.jdbc.queryForObject(
                """
                select count(*)
                from organization_affiliations a
                join organization_affiliations b
                  on a.organization_id = b.organization_id and a.user_id = b.user_id
                 and a.affiliation_type = b.affiliation_type and a.id < b.id
                where a.user_id = ?
                  and a.start_date <= coalesce(b.end_date, date '9999-12-31')
                  and b.start_date <= coalesce(a.end_date, date '9999-12-31')
                """,
                Integer.class,
                person
            )
        );
    }

    /// Sends the requests at the same time and returns their answers in the same order.
    static List<Answer> atOnce(List<Callable<Answer>> requests) {
        List<Answer> answers = new ArrayList<>();
        try (var threads = Executors.newFixedThreadPool(requests.size())) {
            for (var result : threads.invokeAll(requests)) {
                answers.add(result.get());
            }
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        } catch (ExecutionException exception) {
            throw new IllegalStateException(exception);
        }
        return answers;
    }

    /// Makes every write of the history fail until the returned handle is closed.
    final AutoCloseable failingHistory() {
        this.jdbc.execute(
            """
            create or replace function fail_people_history() returns trigger as $$
            begin
                raise exception 'forced history failure';
            end;
            $$ language plpgsql
            """
        );
        this.jdbc.execute(
            "create trigger fail_people_history before insert on audit_logs for each row execute function fail_people_history()"
        );
        return () -> {
            this.jdbc.execute("drop trigger if exists fail_people_history on audit_logs");
            this.jdbc.execute("drop function if exists fail_people_history()");
        };
    }
}
