package io.taskmigo.web.api.v0.ticket;

import static io.taskmigo.web.api.v0.testing.ApiFailures.assertFailure;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import io.taskmigo.ticket.type.application.api.TicketFieldSpec;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Covers custom Field values at the HTTP boundary: what is stored, what is rejected, and how lists treat them.
class TicketCustomValueApiIntegrationTest extends ApiIntegrationTestSupport {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();
    private static final String TICKETS = "/api/v0/tickets";

    private final TicketTypeService ticketTypes;
    private final TicketFieldService fieldService;

    TicketCustomValueApiIntegrationTest(TicketTypeService ticketTypes, TicketFieldService fieldService) {
        this.ticketTypes = ticketTypes;
        this.fieldService = fieldService;
    }

    /**
     * Verifies that every Field type keeps its accepted values unchanged and rejects the others as a whole request.
     *
     * Given: a Type with one constrained Field and a Ticket at each accepted end of its range.
     * Expect: both values read back exactly; each invalid value returns HTTP 400 INVALID_REQUEST on create and on edit,
     * adds no Ticket and changes neither the title sent with it nor the update time.
     */
    @ParameterizedTest(name = "{0}")
    @MethodSource("valuesByType")
    @Tag("requirement:TICKET-FIELD-BR-0002")
    @DisplayName("should keep valid values and reject invalid values of every Field type")
    void shouldKeepValidValuesAndRejectOthersWhenFieldIsConstrained(
        TicketFieldType type,
        Map<String, Object> constraints,
        String lower,
        String upper,
        List<String> invalidValues
    ) {
        // Arrange
        UUID typeId = this.typeWithOptionalField("value", type, constraints);

        // Act
        String lowerPath = this.create(typeId, "Lower", lower);
        String upperPath = this.create(typeId, "Upper", upper);

        // Assert
        JsonNode original = this.data(lowerPath);
        assertThat(original.path("ticket").path("customFields")).isEqualTo(parse("{\"value\":" + lower + "}"));
        assertThat(this.data(upperPath).path("ticket").path("customFields")).isEqualTo(
            parse("{\"value\":" + upper + "}")
        );
        assertThat(invalidValues).allSatisfy(invalid -> {
            assertThatThrownBy(() -> this.create(typeId, "Rejected", invalid)).isInstanceOfSatisfying(
                HttpClientErrorException.class,
                exception -> assertFailure(exception, HttpStatus.BAD_REQUEST, "INVALID_REQUEST")
            );
            String edit = "{\"title\":\"Must not persist\",\"customFields\":{\"value\":" + invalid + "}}";
            assertThatThrownBy(() -> this.api().patchJson(lowerPath, edit)).isInstanceOfSatisfying(
                HttpClientErrorException.class,
                exception -> assertFailure(exception, HttpStatus.BAD_REQUEST, "INVALID_REQUEST")
            );
            assertThat(this.data(lowerPath)).isEqualTo(original);
        });
        assertThat(titles(this.list(typeId, "&sortBy=title"))).containsExactly("Lower", "Upper");
    }

    /**
     * Verifies that an edit is saved as a whole or not at all.
     *
     * Given: a Ticket with a required text, a zero and a No.
     * Expect: an edit that changes the title, the status and both optional values but clears the required text returns
     * HTTP 400 INVALID_REQUEST, and the Ticket keeps every original value and its update time.
     */
    @Test
    @Tag("requirement:TICKET-AC-0003")
    @DisplayName("should keep the whole Ticket when an edit clears a required value")
    void shouldKeepWholeTicketWhenEditClearsRequiredValue() {
        // Arrange
        UUID typeId = this.ticketTypes
            .create(
                OWNER,
                "atomic-edit",
                "Atomic edit",
                List.of(
                    new TicketFieldSpec(this.field("required", TicketFieldType.STRING), null, true, Map.of()),
                    new TicketFieldSpec(this.field("score", TicketFieldType.NUMBER), null, false, Map.of()),
                    new TicketFieldSpec(this.field("flag", TicketFieldType.BOOLEAN), null, false, Map.of())
                )
            )
            .id();
        String path = this.createWith(typeId, "Original", "{\"required\":\"Original\",\"score\":0,\"flag\":false}");
        JsonNode original = this.data(path);

        // Act + Assert
        String edit = """
        {"title":"Must not persist","status":"Closed","customFields":{"score":7,"flag":true,"required":null}}
        """;
        assertThatThrownBy(() -> this.api().patchJson(path, edit)).isInstanceOfSatisfying(
            HttpClientErrorException.class,
            exception -> assertFailure(exception, HttpStatus.BAD_REQUEST, "INVALID_REQUEST")
        );
        assertThat(this.data(path)).isEqualTo(original);
    }

    /**
     * Verifies that an empty text is a value of its own and never matches a missing one.
     *
     * Given: Tickets with an empty text, a nonempty text and no text.
     * Expect: comparing with the empty text finds one Ticket for each operator, and only the stored empty text reads
     * back as a value.
     */
    @Test
    @Tag("requirement:TICKET-QUERY-FR-0002")
    @DisplayName("should tell an empty text from a missing one when filtering and reading")
    void shouldTellEmptyTextFromMissingTextWhenFiltering() {
        // Arrange
        UUID typeId = this.typeWithOptionalField("note", TicketFieldType.STRING, Map.of());
        String empty = this.createWith(typeId, "Empty", "{\"note\":\"\"}");
        this.createWith(typeId, "Filled", "{\"note\":\"text\"}");
        String missing = this.createWith(typeId, "Missing", "{\"note\":null}");

        // Act
        JsonNode equal = this.list(typeId, "&filterBy=object.note == \"\"");
        JsonNode different = this.list(typeId, "&filterBy=object.note != \"\"");

        // Assert
        assertThat(titles(equal)).containsExactly("Empty");
        assertThat(offset(equal).path("totalItems").asInt()).isOne();
        assertThat(titles(different)).containsExactly("Filled");
        assertThat(offset(different).path("totalItems").asInt()).isOne();
        assertThat(this.data(empty).path("ticket").path("customFields")).isEqualTo(parse("{\"note\":\"\"}"));
        assertThat(this.data(missing).path("ticket").path("customFields").has("note")).isFalse();
    }

    /**
     * Verifies that a missing value is last in both directions, before the list is divided into pages.
     *
     * Given: Tickets with a zero, a ten and no score, read two on a page.
     * Expect: the Ticket without a score is alone on page 2 whatever the direction, and both pages count 3 Tickets.
     */
    @ParameterizedTest(name = "sortBy={0}")
    @CsvSource({ "score,Zero,Ten", "-score,Ten,Zero" })
    @Tag("requirement:QUERY-AC-0002")
    @Tag("testcase:SEARCH-TC-0008:5yvWkDfR")
    @DisplayName("should list missing values last before paging")
    void shouldListMissingValuesLastWhenSortedAndPaged(String sortBy, String first, String second) {
        // Arrange
        UUID typeId = this.typeWithOptionalField("score", TicketFieldType.NUMBER, Map.of());
        this.createWith(typeId, "Missing", "{\"score\":null}");
        this.createWith(typeId, "Zero", "{\"score\":0}");
        this.createWith(typeId, "Ten", "{\"score\":10}");

        // Act
        JsonNode firstPage = this.list(typeId, "&pageSize=2&page=1&sortBy=" + sortBy);
        JsonNode secondPage = this.list(typeId, "&pageSize=2&page=2&sortBy=" + sortBy);

        // Assert
        assertThat(titles(firstPage)).containsExactly(first, second);
        assertThat(titles(secondPage)).containsExactly("Missing");
        assertThat(secondPage.path("data").path(0).path("customFields").has("score")).isFalse();
        assertThat(offset(firstPage)).isEqualTo(
            parse("{\"currentPage\":1,\"pageSize\":2,\"totalItems\":3,\"totalPages\":2}")
        );
        assertThat(offset(secondPage)).isEqualTo(
            parse("{\"currentPage\":2,\"pageSize\":2,\"totalItems\":3,\"totalPages\":2}")
        );
    }

    /**
     * Verifies that an unsupported filter or sort fails instead of returning the unfiltered list.
     *
     * Given: a Type with one numeric Field and one Ticket.
     * Expect: an unknown field, a value of another type, an incomplete expression and an unknown sort field each return
     * HTTP 400 with the error code of their option and no data, and the Ticket stays listed without them.
     */
    @ParameterizedTest(name = "{0}")
    @CsvSource(
        delimiter = '|',
        value = {
            "filterBy=object.unknownField == 1 | INVALID_FILTER",
            "filterBy=object.score == \"not a number\" | INVALID_FILTER",
            "filterBy=object.title == | INVALID_FILTER",
            "sortBy=unknownField | INVALID_SORT",
        }
    )
    @Tag("requirement:QUERY-AC-0001")
    @Tag("requirement:QUERY-SORT-FR-0001")
    @DisplayName("should reject an unsupported filter or sort without returning Tickets")
    void shouldRejectListWhenFilterOrSortIsUnsupported(String option, String code) {
        // Arrange
        UUID typeId = this.typeWithOptionalField("score", TicketFieldType.NUMBER, Map.of());
        this.createWith(typeId, "Listed", "{\"score\":5}");

        // Act + Assert
        assertThatThrownBy(() -> this.list(typeId, "&" + option)).isInstanceOfSatisfying(
            HttpClientErrorException.class,
            exception -> assertFailure(exception, HttpStatus.BAD_REQUEST, code)
        );
        assertThat(titles(this.list(typeId, ""))).containsExactly("Listed");
    }

    /**
     * Verifies that the allowed page numbers and sizes are enforced instead of corrected.
     *
     * Given: a page number of 0 or -1, a page size of 0 or a page size above the maximum of 100.
     * Expect: HTTP 422 VALIDATION_ERROR and no data, while the sizes 1 and 100 are accepted.
     */
    @ParameterizedTest
    @ValueSource(strings = { "page=0", "page=-1", "pageSize=0", "pageSize=101" })
    @Tag("requirement:QUERY-PAGINATION-BR-0001")
    @Tag("testcase:SEARCH-TC-0011:X2Xg96TM")
    @DisplayName("should reject a page number or size outside the allowed range")
    void shouldRejectListWhenPageIsOutOfRange(String option) {
        // Arrange
        String path = TICKETS + "?" + option;

        // Act + Assert
        assertThatThrownBy(() -> this.api().get(path)).isInstanceOfSatisfying(
            HttpClientErrorException.class,
            exception -> assertFailure(exception, HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_ERROR")
        );
        assertThat(this.api().getStatus(TICKETS + "?pageSize=1")).isEqualTo(HttpStatus.OK.value());
        assertThat(this.api().getStatus(TICKETS + "?pageSize=100")).isEqualTo(HttpStatus.OK.value());
    }

    /**
     * Verifies that a page number above the highest supported page is rejected instead of failing.
     *
     * Given: page numbers above the highest supported page, at the default and largest page sizes.
     * Expect: HTTP 422 VALIDATION_ERROR, while the highest supported page returns HTTP 200.
     */
    @ParameterizedTest
    @ValueSource(strings = { "page=2147483647", "page=21474838", "page=21474838&pageSize=100" })
    @Tag("requirement:QUERY-PAGINATION-BR-0001")
    @Tag("testcase:SEARCH-TC-0021:YnZe9JRL")
    @DisplayName("[#752] should reject a page above the highest supported page instead of answering a server error")
    void shouldRejectListWhenPageIsAboveHighestSupportedPage(String option) {
        // Arrange
        String path = TICKETS + "?" + option;

        // Act + Assert
        assertThatThrownBy(() -> this.api().get(path)).isInstanceOfSatisfying(
            HttpClientErrorException.class,
            exception -> assertFailure(exception, HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_ERROR")
        );
        assertThat(this.api().getStatus(TICKETS + "?page=21474837&pageSize=100")).isEqualTo(HttpStatus.OK.value());
        assertThat(this.api().getStatus(TICKETS + "?page=21474837")).isEqualTo(HttpStatus.OK.value());
    }

    /**
     * Verifies that a page number that cannot be read is refused without exposing conversion details.
     *
     * Given: a page number that is text or too large for an integer.
     * Expect: HTTP 422 VALIDATION_ERROR whose page form error is the generic message.
     */
    @ParameterizedTest
    @ValueSource(strings = { "page=abc", "page=2147483648" })
    @Tag("requirement:QUERY-PAGINATION-BR-0001")
    @DisplayName("[#752] should reject an unreadable page number with a generic form error")
    void shouldRejectListWhenPageNumberCannotBeRead(String option) {
        // Arrange
        String path = TICKETS + "?" + option;

        // Act + Assert
        assertThatThrownBy(() -> this.api().get(path)).isInstanceOfSatisfying(
            HttpClientErrorException.class,
            exception -> {
                assertFailure(exception, HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_ERROR");
                assertThat(exception.getResponseBodyAsString()).contains("\"page\":\"is invalid\"");
            }
        );
    }

    private static Stream<Arguments> valuesByType() {
        return Stream.of(
            Arguments.of(
                TicketFieldType.STRING,
                Map.of("minLength", 0, "maxLength", 3),
                "\"\"",
                "\"abc\"",
                List.of("\"abcd\"", "1")
            ),
            Arguments.of(
                TicketFieldType.NUMBER,
                Map.of("minimum", 0, "maximum", 10),
                "0",
                "10",
                List.of("-1", "11", "\"5\"")
            ),
            Arguments.of(TicketFieldType.BOOLEAN, Map.of(), "false", "true", List.of("\"false\"", "0")),
            Arguments.of(
                TicketFieldType.DATE,
                Map.of("minimum", "2026-10-10", "maximum", "2026-10-20"),
                "\"2026-10-10\"",
                "\"2026-10-20\"",
                List.of("\"2026-10-09\"", "\"2026-10-21\"", "\"not-a-date\"")
            ),
            Arguments.of(
                TicketFieldType.DATETIME,
                Map.of("minimum", "2026-10-10T00:00:00Z", "maximum", "2026-10-20T00:00:00Z"),
                "\"2026-10-10T00:00:00Z\"",
                "\"2026-10-20T00:00:00Z\"",
                List.of("\"2026-10-09T23:59:59Z\"", "\"2026-10-20T00:00:01Z\"", "\"not-an-instant\"")
            ),
            Arguments.of(
                TicketFieldType.UUID,
                Map.of(),
                "\"0198b1c2-0000-7000-8000-000000000001\"",
                "\"0198b1c2-0000-7000-8000-000000000002\"",
                List.of("\"not-a-uuid\"", "1")
            ),
            Arguments.of(
                TicketFieldType.ENUM,
                Map.of("options", List.of(option("LOW"), option("HIGH"))),
                "\"LOW\"",
                "\"HIGH\"",
                List.of("\"High\"", "\"OTHER\"")
            )
        );
    }

    private static Map<String, Object> option(String key) {
        return Map.of("key", key, "labels", Map.of("en", key));
    }

    private UUID typeWithOptionalField(String key, TicketFieldType type, Map<String, Object> constraints) {
        return this.ticketTypes
            .create(
                OWNER,
                "custom-values",
                "Custom values",
                List.of(new TicketFieldSpec(this.field(key, type), null, false, constraints))
            )
            .id();
    }

    private UUID field(String key, TicketFieldType type) {
        return this.fieldService.create(OWNER, key, Map.of("en", key), type).id();
    }

    /// Creates a Ticket whose only custom Field has a JSON value, and returns the path of the Ticket.
    private String create(UUID typeId, String title, String value) {
        return this.createWith(typeId, title, "{\"value\":" + value + "}");
    }

    private String createWith(UUID typeId, String title, String customFields) {
        String request = """
        {"ticketTypeId":"%s","title":"%s","status":"Open","customFields":%s}
        """.formatted(typeId, title, customFields);
        String created = this.api().postJsonResponse(TICKETS, request);
        return TICKETS + "/" + parse(created).path("data").path("id").asString();
    }

    private JsonNode data(String path) {
        return parse(this.api().get(path)).path("data");
    }

    private JsonNode list(UUID typeId, String options) {
        return parse(this.api().get(TICKETS + "?ticketTypeId=" + typeId + options));
    }

    private static List<String> titles(JsonNode response) {
        return response
            .path("data")
            .valueStream()
            .map(ticket -> ticket.path("title").asString())
            .toList();
    }

    private static JsonNode offset(JsonNode response) {
        return response.path("meta").path("pagination").path("offset");
    }

    private static JsonNode parse(String body) {
        return JsonMapper.builder().build().readTree(body);
    }
}
