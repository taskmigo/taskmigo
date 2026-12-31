package io.taskmigo.web.api.v0.support.pagination;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.zaxxer.hikari.HikariDataSource;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.web.api.v0.testing.AccessScopeTestSupport;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.TestPropertySource;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import tools.jackson.databind.JsonNode;

/// Covers the page number of every paginated list at the HTTP boundary.
@TestPropertySource(properties = "taskmigo.acl-log.recording=true")
@Tag("feature/search")
class PaginatedListApiIntegrationTest extends AccessScopeTestSupport {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();

    /// Every paginated list, with the parameters that it needs besides the page.
    private static final List<String> LISTS = List.of(
        "/acl-logs",
        "/acl-logs/{requestId}/statements?tookPart=true",
        "/audit/{entityType}/logs",
        "/grants/users",
        "/groups",
        "/organization-directory/people",
        "/organization-directory/projects",
        "/organization-people",
        "/organizations/{organizationId}/history",
        "/project-members",
        "/projects/{projectId}/history",
        "/roles",
        "/statements",
        "/tickets",
        "/tickets/{ticketId}/discussions",
        "/tickets/{ticketId}/discussions/{discussionId}/comments",
        "/tickets/{ticketId}/history",
        "/users"
    );

    private final HikariDataSource connections;
    private final TicketTypeService ticketTypes;
    private final TicketService tickets;
    private final RequestMappingHandlerMapping mappings;

    PaginatedListApiIntegrationTest(
        ApplicationContext context,
        HikariDataSource connections,
        TicketTypeService ticketTypes,
        TicketService tickets,
        RequestMappingHandlerMapping mappings
    ) {
        super(context);
        this.connections = connections;
        this.ticketTypes = ticketTypes;
        this.tickets = tickets;
        this.mappings = mappings;
    }

    /**
     * Verifies that the lists covered here are all the paginated lists of the API.
     *
     * Given: every handler that binds a page number.
     * Expect: exactly the paths that the other tests of this class call.
     */
    @Test
    @DisplayName("should cover every paginated list")
    void shouldCoverEveryListWhenHandlerBindsAPage() {
        // Act
        List<String> paginated = this.mappings
            .getHandlerMethods()
            .entrySet()
            .stream()
            .filter(entry ->
                Arrays.asList(entry.getValue().getMethod().getParameterTypes()).contains(OffsetPageRequest.class)
            )
            .flatMap(entry -> entry.getKey().getPatternValues().stream())
            .map(pattern -> pattern.substring("/api/v{version}".length()))
            .toList();

        // Assert
        assertThat(paginated).containsExactlyInAnyOrderElementsOf(
            LISTS.stream()
                .map(list -> list.split("\\?")[0])
                .toList()
        );
    }

    /**
     * Verifies that a very large page number is never answered as a server error.
     *
     * Given: every paginated list, with page numbers around and far above the highest supported page.
     * Expect: HTTP 200 up to the highest supported page, and HTTP 422 VALIDATION_ERROR on the page above it.
     */
    @Test
    @Tag("requirement:QUERY-PAGINATION-BR-0001")
    @Tag("testcase:SEARCH-TC-0019:BcloMmyS")
    @DisplayName("[#752] should never answer a very large page number as a server error on any paginated list")
    void shouldNotFailWhenPageNumberIsVeryLarge() {
        // Arrange
        List<String> lists = this.existingLists();

        // Act + Assert
        assertThat(lists).allSatisfy(list -> {
            for (String answered : List.of("page=1000000", "page=21474837", "page=21474837&pageSize=100")) {
                Answer response = this.read(list, answered);
                assertThat(response.status()).as("%s %s", list, answered).isEqualTo(200);
            }
            for (String refused : List.of("page=21474838", "page=21474838&pageSize=100", "page=2147483647")) {
                Answer response = this.read(list, refused);
                assertThat(response.status()).as("%s %s", list, refused).isEqualTo(422);
                assertThat(response.json().path("error").path("code").asString()).isEqualTo("VALIDATION_ERROR");
            }
        });
    }

    /**
     * Verifies that a page number that cannot be read is refused without exposing conversion details.
     *
     * Given: every paginated list, with a page number that is text or too large for an integer.
     * Expect: HTTP 422 VALIDATION_ERROR whose page form error is the generic message.
     */
    @ParameterizedTest
    @ValueSource(strings = { "page=abc", "page=2147483648" })
    @Tag("requirement:QUERY-PAGINATION-BR-0001")
    @Tag("testcase:SEARCH-TC-0020:wfPrVzYE")
    @DisplayName("[#752] should refuse an unreadable page number on any paginated list")
    void shouldRefuseEveryListWhenPageNumberCannotBeRead(String option) {
        // Arrange
        List<String> lists = this.existingLists();

        // Act + Assert
        assertThat(lists).allSatisfy(list -> {
            Answer response = this.read(list, option);
            assertThat(response.status()).as(list).isEqualTo(422);
            JsonNode error = response.json().path("error");
            assertThat(error.path("code").asString()).isEqualTo("VALIDATION_ERROR");
            assertThat(error.path("formErrors").path("page").asString()).isEqualTo("is invalid");
        });
    }

    /// Entries are written in order, so once the last request is stored the background writer is idle.
    @AfterEach
    void waitForWriter() {
        this.waitUntilLogged(this.get(this.operator, "/api/v0/groups").requestId());
        await()
            .atMost(Duration.ofSeconds(15))
            .until(() -> this.connections.getHikariPoolMXBean().getActiveConnections() == 0);
    }

    private void waitUntilLogged(String requestId) {
        await()
            .atMost(Duration.ofSeconds(15))
            .until(
                () ->
                    this.jdbc
                        .queryForList(
                            "select request_id from acl_log_entries where request_id = ?",
                            UUID.class,
                            UUID.fromString(requestId)
                        )
                        .size() == 1
            );
    }

    /// Returns the address of every list, each about a resource that exists.
    private List<String> existingLists() {
        UUID ticket = this.ticket();
        ResponseEntity<String> discussion = this.api().send(
            HttpMethod.POST,
            "/api/v0/tickets/" + ticket + "/discussions",
            Map.of(),
            """
            {"title":"Topic","description":"About the topic"}
            """
        );
        String discussionId = parse(discussion).path("data").path("id").asString();
        String requestId = this.get(this.operator, "/api/v0/roles").requestId();
        // The access log is written after the answer, so wait until the request can be explained.
        this.waitUntilLogged(requestId);
        return LISTS.stream()
            .map(
                list ->
                    "/api/v0" +
                    list
                        .replace("{organizationId}", OWNER.organizationId().toString())
                        .replace("{projectId}", this.project.id().toString())
                        .replace("{ticketId}", ticket.toString())
                        .replace("{discussionId}", discussionId)
                        .replace("{requestId}", requestId)
                        .replace("{entityType}", "user")
            )
            .toList();
    }

    private UUID ticket() {
        UUID type = this.ticketTypes.create(OWNER, "paging-" + UUID.randomUUID(), "Type", List.of()).id();
        UUID actor = Objects.requireNonNull(
            this.jdbc.queryForObject("select id from users where username = 'system'", UUID.class)
        );
        return AuditContexts.call(
            AuditContext.system("test", AuditExecutor.test("web-test"), AuditCause.job("seed-ticket")),
            () -> this.tickets.create(OWNER, type, "Paging", "OPEN", Map.of(), actor, null)
        );
    }

    /// Reads a list. Who holds something in an Organization or a Project is listed for its administrator only.
    private Answer read(String list, String option) {
        String organizationList = Stream.of(
            "grants/users",
            "organization-people",
            "organization-directory/people",
            "organization-directory/projects"
        )
            .filter(name -> list.endsWith("/" + name))
            .findFirst()
            .orElse(null);
        if (organizationList != null) {
            String path = this.organization.at(organizationList);
            return this.get(this.organization.administrator(), path + "&" + option);
        }
        if (list.endsWith("/project-members")) {
            return this.get(this.project.administrator(), this.project.at("project-members") + "&" + option);
        }
        String history = "projects/" + this.project.id() + "/history";
        if (list.endsWith("/" + history)) {
            return this.get(this.operator, this.organization.at(history) + "&" + option);
        }
        String separator = list.contains("?") ? "&" : "?";
        if (list.startsWith("/api/v0/acl-logs/")) {
            return this.get(this.operator, list + separator + option);
        }
        ResponseEntity<String> response = this.api().send(HttpMethod.GET, list + separator + option, Map.of(), null);
        return new Answer(response.getStatusCode().value(), parse(response), "");
    }

    private static JsonNode parse(ResponseEntity<String> response) {
        return JSON.readTree(Objects.requireNonNull(response.getBody()));
    }
}
