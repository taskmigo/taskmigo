package io.taskmigo.web.api.v0.support.pagination;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Covers the page number of every paginated list at the HTTP boundary.
class PaginatedListApiIntegrationTest extends ApiIntegrationTestSupport {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();
    private static final JsonMapper JSON = JsonMapper.builder().build();

    /// Every paginated list, with the parameters that it needs besides the page.
    private static final List<String> LISTS = List.of(
        "/acl-logs",
        "/acl-logs/{requestId}/statements?tookPart=true",
        "/audit/{entityType}/logs",
        "/grants/users?organizationId={organizationId}",
        "/groups",
        "/organizations/{organizationId}/history",
        "/roles",
        "/statements",
        "/tickets",
        "/tickets/{ticketId}/discussions",
        "/tickets/{ticketId}/discussions/{discussionId}/comments",
        "/tickets/{ticketId}/history",
        "/users"
    );

    private final TicketTypeService ticketTypes;
    private final TicketService tickets;
    private final JdbcTemplate jdbc;
    private final RequestMappingHandlerMapping mappings;

    PaginatedListApiIntegrationTest(
        TicketTypeService ticketTypes,
        TicketService tickets,
        JdbcTemplate jdbc,
        RequestMappingHandlerMapping mappings
    ) {
        this.ticketTypes = ticketTypes;
        this.tickets = tickets;
        this.jdbc = jdbc;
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
                ResponseEntity<String> response = this.read(list, answered);
                assertThat(response.getStatusCode().value()).as("%s %s", list, answered).isEqualTo(200);
            }
            for (String refused : List.of("page=21474838", "page=21474838&pageSize=100", "page=2147483647")) {
                ResponseEntity<String> response = this.read(list, refused);
                assertThat(response.getStatusCode().value()).as("%s %s", list, refused).isEqualTo(422);
                assertThat(parse(response).path("error").path("code").asString()).isEqualTo("VALIDATION_ERROR");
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
            ResponseEntity<String> response = this.read(list, option);
            assertThat(response.getStatusCode().value()).as(list).isEqualTo(422);
            JsonNode error = parse(response).path("error");
            assertThat(error.path("code").asString()).isEqualTo("VALIDATION_ERROR");
            assertThat(error.path("formErrors").path("page").asString()).isEqualTo("is invalid");
        });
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
        String requestId = Objects.requireNonNull(discussion.getHeaders().getFirst("X-Request-Id"));
        return LISTS.stream()
            .map(
                list ->
                    "/api/v0" +
                    list
                        .replace("{organizationId}", OWNER.organizationId().toString())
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

    private ResponseEntity<String> read(String list, String option) {
        String separator = list.contains("?") ? "&" : "?";
        return this.api().send(HttpMethod.GET, list + separator + option, Map.of(), null);
    }

    private static JsonNode parse(ResponseEntity<String> response) {
        return JSON.readTree(Objects.requireNonNull(response.getBody()));
    }
}
