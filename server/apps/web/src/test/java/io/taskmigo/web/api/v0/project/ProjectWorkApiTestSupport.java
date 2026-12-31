package io.taskmigo.web.api.v0.project;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.context.ApplicationContext;

/// Creates work in Organizations and Projects through the real API, and names one of everything that was created.
abstract class ProjectWorkApiTestSupport extends AccessScopeTestSupport {

    /// A second Project of the first Organization.
    protected Place sibling;

    ProjectWorkApiTestSupport(ApplicationContext context) {
        super(context);
    }

    @BeforeEach
    void prepareSibling() {
        this.sibling = this.project(this.organization, "two");
    }

    /// Sets up access for the default Organization, as the migration does, and returns it as a place.
    protected final Place defaultOrganization() {
        UUID id = DefaultOrganization.ID;
        UUID person = this.person();
        AuditContexts.run(CONTEXT, () -> this.provisioning.setUp(id, null, List.of(person)));
        return new Place(AccessScope.organization(id), "?organizationId=" + id, person);
    }

    /// Creates a Field "score", a Type "task" that uses it and one Ticket with a discussion, a comment and a deleted
    /// comment, all under the same keys in every place.
    protected final Work work(Place place, String dataType, Object value, String title) {
        UUID person = place.administrator();
        UUID field = this.create(person, place, "ticket-fields", field("score", dataType));
        UUID type = this.create(person, place, "ticket-types", type("task", field));
        UUID ticket = this.create(person, place, "tickets", ticket(type, title, Map.of("score", value)));
        UUID discussion = this.create(
            person,
            place,
            "tickets/" + ticket + "/discussions",
            Map.of("title", "Topic of " + title, "description", "Text")
        );
        String comments = "tickets/" + ticket + "/discussions/" + discussion + "/comments";
        UUID comment = this.create(person, place, comments, Map.of("body", "Kept comment"));
        UUID deleted = this.create(person, place, comments, Map.of("body", "Deleted comment"));
        assertThat(this.call(person, "DELETE", place.at("ticket-comments/" + deleted), null).status()).isEqualTo(200);
        UUID template = UUID.fromString(
            this.get(person, place.at("ticket-types/" + type))
                .data()
                .path("currentTemplate")
                .path("id")
                .asString()
        );
        return new Work(place, field, type, template, ticket, discussion, comment, deleted);
    }

    protected static Map<String, Object> field(String key, String dataType) {
        return Map.of("key", key, "labels", Map.of("en", key), "dataType", dataType);
    }

    protected static Map<String, Object> type(String key, UUID field) {
        return Map.of("key", key, "name", "Task", "fields", List.of(Map.of("fieldId", field, "required", false)));
    }

    protected static Map<String, Object> ticket(UUID type, String title, Map<String, ?> customFields) {
        return Map.of("ticketTypeId", type, "title", title, "status", "OPEN", "customFields", customFields);
    }

    /// Returns the identities that a list shows the caller.
    protected final List<String> listed(UUID person, Place place, String resource) {
        Answer answer = this.get(person, place.at(resource));
        assertThat(answer.status())
            .as(resource + " " + answer.json())
            .isEqualTo(200);
        return answer
            .data()
            .valueStream()
            .map(item -> item.path("id").asString())
            .toList();
    }

    /// Adds a parameter to the address of an operation in a place.
    protected static String at(Place place, String path, String name, String value) {
        return place.at(path) + "&" + name + "=" + URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    /// Reads and changes the work of one place with another place selected.
    protected final Map<String, Answer> address(UUID person, Place selected, Work own, Work foreign) {
        Map<String, Answer> answers = this.changes(person, selected, own, foreign);
        String ticket = "tickets/" + foreign.ticket();
        for (String path : List.of(
            ticket,
            ticket + "/history",
            ticket + "/discussions",
            ticket + "/discussions/" + foreign.discussion(),
            ticket + "/discussions/" + foreign.discussion() + "/comments",
            ticket + "/discussions/" + foreign.discussion() + "/comments/" + foreign.comment() + "/revisions",
            "tickets/" + own.ticket() + "/discussions/" + foreign.discussion(),
            "ticket-types/" + foreign.type(),
            "ticket-types/" + foreign.type() + "/templates",
            "ticket-types/" + foreign.type() + "/templates/" + foreign.template(),
            "ticket-types/" + own.type() + "/templates/" + foreign.template(),
            "ticket-fields/" + foreign.field()
        )) {
            answers.put("GET " + position(path, foreign), this.get(person, selected.at(path)));
        }
        answers.put(
            "type with a foreign Field",
            this.call(person, "POST", selected.at("ticket-types"), type("mixed", foreign.field()))
        );
        answers.put("template with a foreign Field", this.newTemplate(person, selected, own, foreign.field()));
        return answers;
    }

    /// Tries every change of work. New work is tried only for work of the selected place.
    protected final Map<String, Answer> changes(UUID person, Place selected, Work own, Work target) {
        String ticket = "tickets/" + target.ticket();
        Map<String, Answer> answers = new LinkedHashMap<>();
        answers.put(
            "new Ticket",
            this.call(person, "POST", selected.at("tickets"), ticket(target.type(), "New", Map.of()))
        );
        answers.put("Ticket", this.call(person, "PATCH", selected.at(ticket), Map.of("title", "Changed")));
        answers.put(
            "new discussion",
            this.call(
                person,
                "POST",
                selected.at(ticket + "/discussions"),
                Map.of("title", "New", "description", "New")
            )
        );
        answers.put(
            "new comment",
            this.call(
                person,
                "POST",
                selected.at(ticket + "/discussions/" + target.discussion() + "/comments"),
                Map.of("body", "New")
            )
        );
        answers.put(
            "comment",
            this.call(
                person,
                "PATCH",
                selected.at("ticket-comments/" + target.comment()),
                Map.of("body", "Changed", "version", 0)
            )
        );
        answers.put(
            "deletion of a comment",
            this.call(person, "DELETE", selected.at("ticket-comments/" + target.comment()), null)
        );
        answers.put(
            "restoration of a comment",
            this.call(person, "POST", selected.at("ticket-comments/" + target.deletedComment() + "/restore"), null)
        );
        answers.put(
            "Type",
            this.call(person, "PATCH", selected.at("ticket-types/" + target.type()), Map.of("name", "Changed"))
        );
        answers.put("Template", this.newTemplate(person, selected, target, own.field()));
        answers.put(
            "Field",
            this.call(
                person,
                "PATCH",
                selected.at("ticket-fields/" + target.field()),
                Map.of("labels", Map.of("en", "Changed"))
            )
        );
        if (own.equals(target)) {
            answers.put("new Type", this.call(person, "POST", selected.at("ticket-types"), type("late", own.field())));
            answers.put("new Field", this.call(person, "POST", selected.at("ticket-fields"), field("late", "STRING")));
        }
        return answers;
    }

    private Answer newTemplate(UUID person, Place selected, Work target, UUID field) {
        return this.call(
            person,
            "POST",
            selected.at("ticket-types/" + target.type() + "/templates"),
            Map.of(
                "expectedTemplateVersionId",
                target.template(),
                "fields",
                List.of(Map.of("fieldId", field, "required", true))
            )
        );
    }

    /// Collects everything that can be read about the work.
    protected final String read(Work work) {
        String ticket = "tickets/" + work.ticket();
        List<String> parts = new ArrayList<>();
        for (String path : List.of(
            ticket,
            ticket + "/history",
            ticket + "/discussions/" + work.discussion(),
            ticket + "/discussions/" + work.discussion() + "/comments/" + work.comment() + "/revisions",
            "ticket-types/" + work.type(),
            "ticket-types/" + work.type() + "/templates",
            "ticket-fields/" + work.field()
        )) {
            Answer answer = this.get(work.place().administrator(), work.place().at(path));
            assertThat(answer.status())
                .as(path + " " + answer.json())
                .isEqualTo(200);
            parts.add(answer.data().toString());
        }
        return parts.toString();
    }

    /// Counts what is stored of work, so that a refused change can be proven to store nothing.
    protected final Map<String, @Nullable Object> storedWork() {
        return this.jdbc.queryForMap(
            """
            select (select count(*) from tickets) as tickets,
                   (select count(*) from ticket_discussions) as discussions,
                   (select count(*) from ticket_comments) as comments,
                   (select count(*) from ticket_comment_revisions) as revisions,
                   (select count(*) from ticket_comment_events) as comment_events,
                   (select count(*) from ticket_types) as types,
                   (select count(*) from eav_schema_versions) as templates,
                   (select count(*) from ticket_field_registry) as fields,
                   (select count(*) from audit_logs) as events
            """
        );
    }

    /// Names a path by the place of its foreign identities, so that two attempts can be compared.
    private static String position(String path, Work foreign) {
        return path
            .replace(foreign.ticket().toString(), "ticket")
            .replace(foreign.discussion().toString(), "discussion")
            .replace(foreign.comment().toString(), "comment")
            .replace(foreign.type().toString(), "type")
            .replace(foreign.template().toString(), "template")
            .replace(foreign.field().toString(), "field");
    }

    /// Names work that does not exist.
    protected static Work unknown(Place place) {
        return new Work(
            place,
            UUID.randomUUID(),
            UUID.randomUUID(),
            UUID.randomUUID(),
            UUID.randomUUID(),
            UUID.randomUUID(),
            UUID.randomUUID(),
            UUID.randomUUID()
        );
    }

    /// Names one of everything that belongs to a place.
    record Work(
        Place place,
        UUID field,
        UUID type,
        UUID template,
        UUID ticket,
        UUID discussion,
        UUID comment,
        UUID deletedComment
    ) {}
}
