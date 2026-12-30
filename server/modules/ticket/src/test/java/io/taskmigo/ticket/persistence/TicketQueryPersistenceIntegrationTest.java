package io.taskmigo.ticket.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression;
import io.taskmigo.authorization.object.model.ObjectAuthorizationPredicateModels;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.FilterByCompiler;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryPath;
import io.taskmigo.query.QueryPredicate;
import io.taskmigo.query.QuerySort;
import io.taskmigo.testing.postgres.ResettablePostgresTest;
import io.taskmigo.ticket.TicketTestApplication;
import io.taskmigo.ticket.application.TicketQueryFieldCatalog;
import io.taskmigo.ticket.application.api.TicketInfo;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldStatus;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import io.taskmigo.ticket.type.application.api.TicketFieldSpec;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import jakarta.persistence.EntityManagerFactory;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestConstructor;

@ResettablePostgresTest
@SpringBootTest(classes = TicketTestApplication.class)
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@Tag("feature/search")
@Tag("feature/ticket-fields")
@Tag("feature/ticket-types")
@Tag("feature/tickets")
class TicketQueryPersistenceIntegrationTest {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();

    private final TicketTypeService ticketTypes;
    private final TicketFieldService fieldService;
    private final TicketService tickets;
    private final TicketQueryFieldCatalog fields;
    private final ListTicketsQuerySchema listSchema;
    private final JdbcTemplate jdbc;
    private final EntityManagerFactory entityManagerFactory;

    TicketQueryPersistenceIntegrationTest(
        TicketTypeService ticketTypes,
        TicketFieldService fieldService,
        TicketService tickets,
        TicketQueryFieldCatalog fields,
        ListTicketsQuerySchema listSchema,
        JdbcTemplate jdbc,
        EntityManagerFactory entityManagerFactory
    ) {
        this.ticketTypes = ticketTypes;
        this.fieldService = fieldService;
        this.tickets = tickets;
        this.fields = fields;
        this.listSchema = listSchema;
        this.jdbc = jdbc;
        this.entityManagerFactory = entityManagerFactory;
    }

    @BeforeEach
    void verifyScenarioIsolation() {
        assertThat(this.jdbc.queryForObject("select count(*) from ticket_types", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from ticket_field_registry", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from tickets", Long.class)).isZero();
    }

    @Tag("testcase:TICKETS-TC-0057:jv0NV9pC")
    @Test
    @DisplayName("typed EAV filter and Object Authorization are combined before database pagination")
    void shouldFilterAndAuthorizeBeforePagination() {
        UUID actor = insertUser("query-auth-actor");
        UUID typeId = createType("query-auth", List.of(field("score", "Score", TicketFieldType.NUMBER, true)));
        for (int score = 1; score <= 5; score++) {
            this.tickets.create(OWNER, typeId, "Ticket " + score, "OPEN", Map.of("score", score), actor, null);
        }
        QueryFieldContext context = this.fields.in(AccessScope.organization(OWNER.organizationId()));
        ListQuerySpec<TicketInfo> query = new ListQuerySpec<>(
            compile(context, "object.score >= 2"),
            context,
            List.of(new QuerySort(QueryPath.of("score"), QuerySort.Direction.ASC))
        );
        ObjectAuthorizationPredicate<TicketInfo> authorization = ObjectAuthorizationPredicateModels.from(
            this.listSchema,
            context,
            new ObjectAuthorizationExpression.Binary(
                ObjectAuthorizationExpression.BinaryOperator.GREATER_OR_EQUAL,
                new ObjectAuthorizationExpression.Reference("object", List.of("score")),
                new ObjectAuthorizationExpression.Literal(4)
            )
        );

        OffsetPage<TicketInfo> page = this.tickets.list(OWNER, 1, 2, typeId, query, authorization);

        assertThat(page.totalItems()).isEqualTo(2);
        assertThat(page.totalPages()).isEqualTo(1);
        assertThat(page.items())
            .extracting(ticket -> ticket.customFields().get("score"))
            .containsExactly(new BigDecimal("4"), new BigDecimal("5"));
    }

    @Test
    @Tag("requirement:AUTHORIZATION-FR-0021")
    @DisplayName("reads the field keys of all Organizations apart from those of all Projects")
    void shouldReadKeysByKindOfOwner() {
        this.fieldService.create(OWNER, "customerTier", Map.of("en", "Tier"), TicketFieldType.NUMBER);

        assertThat(this.fieldService.organizationKeys()).containsExactly("customerTier");
        assertThat(this.fieldService.projectKeys()).isEmpty();
    }

    @Tag("testcase:SEARCH-TC-0008:5yvWkDfR")
    @Test
    @DisplayName("typed custom sorting keeps missing values last without adding a tie breaker")
    void shouldSortTypedValuesWithMissingLastWithoutImplicitTieBreaker() {
        UUID actor = insertUser("query-sort-actor");
        UUID typeId = createType("query-sort", List.of(field("dueDate", "Due date", TicketFieldType.DATE, false)));
        UUID late = this.tickets.create(
            OWNER,
            typeId,
            "Late",
            "OPEN",
            Map.of("dueDate", LocalDate.parse("2026-10-20")),
            actor,
            null
        );
        UUID missing = this.tickets.create(OWNER, typeId, "Missing", "OPEN", Map.of(), actor, null);
        UUID firstTie = this.tickets.create(
            OWNER,
            typeId,
            "Tie A",
            "OPEN",
            Map.of("dueDate", LocalDate.parse("2026-10-10")),
            actor,
            null
        );
        UUID secondTie = this.tickets.create(
            OWNER,
            typeId,
            "Tie B",
            "OPEN",
            Map.of("dueDate", LocalDate.parse("2026-10-10")),
            actor,
            null
        );
        QueryFieldContext context = this.fields.in(AccessScope.organization(OWNER.organizationId()));
        ListQuerySpec<TicketInfo> query = new ListQuerySpec<>(
            compile(context, null),
            context,
            List.of(new QuerySort(QueryPath.of("dueDate"), QuerySort.Direction.ASC))
        );
        ObjectAuthorizationPredicate<TicketInfo> allow = ObjectAuthorizationPredicateModels.constant(
            this.listSchema,
            context,
            true
        );

        OffsetPage<TicketInfo> page = this.tickets.list(OWNER, 1, 10, typeId, query, allow);

        assertThat(page.items()).hasSize(4);
        assertThat(page.items().subList(0, 2))
            .extracting(TicketInfo::id)
            .containsExactlyInAnyOrder(firstTie, secondTie);
        assertThat(page.items().get(2).id()).isEqualTo(late);
        assertThat(page.items().get(3).id()).isEqualTo(missing);
    }

    @Tag("testcase:TICKETS-TC-0055:AY93XhOt")
    @Test
    @DisplayName("shared fields preserve numeric query and authorization semantics across types and retired versions")
    void shouldQueryAcrossTypesWhenFieldIdentityIsShared() {
        UUID actor = insertUser("query-shared-field-actor");
        UUID fieldId = this.fieldService
            .create(OWNER, "customerTier", Map.of("en", "Tier"), TicketFieldType.NUMBER)
            .id();
        TicketFieldSpec spec = new TicketFieldSpec(fieldId, null, false, Map.of());
        UUID firstType = createType("query-shared-a", List.of(spec));
        UUID secondType = createType("query-shared-b", List.of(spec));
        UUID oldVersion = this.ticketTypes.get(OWNER, firstType).currentTemplate().id();
        UUID high = this.tickets.create(
            OWNER,
            firstType,
            "High",
            "SHARED_QUERY",
            Map.of("customerTier", 10),
            actor,
            null
        );
        this.ticketTypes.createTemplate(OWNER, firstType, oldVersion, List.of(spec));
        UUID low = this.tickets.create(OWNER, firstType, "Low", "SHARED_QUERY", Map.of("customerTier", 2), actor, null);
        UUID highest = this.tickets.create(
            OWNER,
            secondType,
            "Highest",
            "SHARED_QUERY",
            Map.of("customerTier", 20),
            actor,
            null
        );
        UUID missingType = createType("query-shared-missing", List.of());
        UUID missing = this.tickets.create(OWNER, missingType, "Missing", "SHARED_QUERY", Map.of(), actor, null);
        this.fieldService.update(OWNER, fieldId, null, TicketFieldStatus.ARCHIVED);

        QueryFieldContext context = this.fields.in(AccessScope.organization(OWNER.organizationId()));
        ObjectAuthorizationPredicate<TicketInfo> allow = ObjectAuthorizationPredicateModels.constant(
            this.listSchema,
            context,
            true
        );

        ListQuerySpec<TicketInfo> ascending = new ListQuerySpec<>(
            compile(context, "object.status == \"SHARED_QUERY\""),
            context,
            List.of(new QuerySort(QueryPath.of("customerTier"), QuerySort.Direction.ASC))
        );
        ListQuerySpec<TicketInfo> descending = new ListQuerySpec<>(
            ascending.predicate(),
            context,
            List.of(new QuerySort(QueryPath.of("customerTier"), QuerySort.Direction.DESC))
        );
        ListQuerySpec<TicketInfo> unequal = new ListQuerySpec<>(
            compile(context, "object.customerTier != 2"),
            context,
            ascending.sorting()
        );
        assertThat(this.tickets.list(OWNER, 1, 10, null, ascending, allow).items())
            .extracting(TicketInfo::id)
            .containsExactly(low, high, highest, missing);
        assertThat(this.tickets.list(OWNER, 1, 10, null, descending, allow).items())
            .extracting(TicketInfo::id)
            .containsExactly(highest, high, low, missing);
        assertThat(this.tickets.list(OWNER, 1, 10, null, unequal, allow).items())
            .extracting(TicketInfo::id)
            .containsExactly(high, highest);

        ObjectAuthorizationPredicate<TicketInfo> authorized = ObjectAuthorizationPredicateModels.from(
            this.listSchema,
            context,
            new ObjectAuthorizationExpression.Binary(
                ObjectAuthorizationExpression.BinaryOperator.GREATER_OR_EQUAL,
                new ObjectAuthorizationExpression.Reference("object", List.of("customerTier")),
                new ObjectAuthorizationExpression.Literal(10)
            )
        );
        OffsetPage<TicketInfo> first = this.tickets.list(OWNER, 1, 1, null, ascending, authorized);
        OffsetPage<TicketInfo> second = this.tickets.list(OWNER, 2, 1, null, ascending, authorized);
        assertThat(first.totalItems()).isEqualTo(2);
        assertThat(first.totalPages()).isEqualTo(2);
        assertThat(first.items()).extracting(TicketInfo::id).containsExactly(high);
        assertThat(second.items()).extracting(TicketInfo::id).containsExactly(highest);
    }

    @Tag("testcase:TICKETS-TC-0056:zAWsOohe")
    @Test
    @Tag("requirement:TICKET-QUERY-FR-0006")
    @DisplayName("one ENUM field matches Single and Multiple snapshots by exact option key")
    void shouldQueryMixedEnumSelectionModes() {
        UUID actor = insertUser("query-enum-mode-actor");
        UUID fieldId = this.fieldService
            .create(OWNER, "components", Map.of("en", "Components"), TicketFieldType.ENUM)
            .id();
        List<Map<String, Object>> options = List.of(option("api"), option("web"), option("web-admin"));
        UUID typeId = createType(
            "query-enum-mode",
            List.of(new TicketFieldSpec(fieldId, null, false, Map.of("options", options)))
        );
        UUID singleWeb = createEnumTicket(typeId, "Single web", Map.of("components", "web"), actor);
        UUID singleAdmin = createEnumTicket(typeId, "Single admin", Map.of("components", "web-admin"), actor);
        UUID singleNone = createEnumTicket(typeId, "Single none", Map.of(), actor);
        this.ticketTypes.createTemplate(
            OWNER,
            typeId,
            this.ticketTypes.get(OWNER, typeId).currentTemplate().id(),
            List.of(new TicketFieldSpec(fieldId, null, false, Map.of("options", options, "multiple", true)))
        );
        UUID multipleWeb = createEnumTicket(typeId, "Multiple web", Map.of("components", List.of("web")), actor);
        UUID multipleBoth = createEnumTicket(
            typeId,
            "Multiple both",
            Map.of("components", List.of("web", "api")),
            actor
        );
        UUID multipleNone = createEnumTicket(typeId, "Multiple none", Map.of("components", List.of()), actor);

        assertThat(matching("object.components == \"web\"")).containsExactlyInAnyOrder(singleWeb);
        assertThat(matching("object.components != \"web\"")).containsExactlyInAnyOrder(singleAdmin);
        assertThat(matching("contains(object.components, \"web\")")).containsExactlyInAnyOrder(
            singleWeb,
            multipleWeb,
            multipleBoth
        );
        assertThat(matching("contains(object.components, \"we\")")).isEmpty();
        assertThat(matching("object.components == null")).containsExactlyInAnyOrder(singleNone, multipleNone);
        assertThat(matching("object.components != null")).containsExactlyInAnyOrder(
            singleWeb,
            singleAdmin,
            multipleWeb,
            multipleBoth
        );
    }

    private UUID createEnumTicket(UUID typeId, String title, Map<String, Object> values, UUID actor) {
        return this.tickets.create(OWNER, typeId, title, "OPEN", values, actor, null);
    }

    private List<UUID> matching(String source) {
        QueryFieldContext context = this.fields.in(AccessScope.organization(OWNER.organizationId()));
        ListQuerySpec<TicketInfo> query = new ListQuerySpec<>(compile(context, source), context, List.of());
        ObjectAuthorizationPredicate<TicketInfo> allow = ObjectAuthorizationPredicateModels.constant(
            this.listSchema,
            context,
            true
        );
        return this.tickets.list(OWNER, 1, 50, null, query, allow).items().stream().map(TicketInfo::id).toList();
    }

    private static Map<String, Object> option(String key) {
        return Map.of("key", key, "labels", Map.of("en", key));
    }

    @Tag("testcase:TICKETS-TC-0060:9hZ2q8rB")
    @Test
    @DisplayName("lists a page of one or twenty Tickets with the same number of SQL statements")
    void shouldListWithConstantNumberOfStatements() {
        UUID actor = insertUser("query-count-actor");
        TicketFieldSpec score = field("countScore", "Score", TicketFieldType.NUMBER, false);
        UUID firstType = createType("query-count-a", List.of(score));
        this.tickets.create(OWNER, firstType, "Ticket 0", "OPEN", Map.of("countScore", 0), actor, null);
        long single = countListStatements(1);

        UUID secondType = createType("query-count-b", List.of(score));
        this.ticketTypes.createTemplate(
            OWNER,
            firstType,
            this.ticketTypes.get(OWNER, firstType).currentTemplate().id(),
            List.of(score)
        );
        for (int index = 1; index < 20; index++) {
            UUID typeId = index % 2 == 0 ? firstType : secondType;
            this.tickets.create(OWNER, typeId, "Ticket " + index, "OPEN", Map.of("countScore", index), actor, null);
        }

        assertThat(countListStatements(20)).isEqualTo(single).isEqualTo(6);
    }

    /// Counts the statements of one list call; the page stays unfilled so no total count query is issued.
    private long countListStatements(int expectedItems) {
        QueryFieldContext context = this.fields.in(AccessScope.organization(OWNER.organizationId()));
        ListQuerySpec<TicketInfo> query = new ListQuerySpec<>(compile(context, null), context, List.of());
        ObjectAuthorizationPredicate<TicketInfo> allow = ObjectAuthorizationPredicateModels.constant(
            this.listSchema,
            context,
            true
        );
        var statistics = this.entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        boolean enabled = statistics.isStatisticsEnabled();
        statistics.setStatisticsEnabled(true);
        try {
            long before = statistics.getPrepareStatementCount();
            OffsetPage<TicketInfo> page = this.tickets.list(OWNER, 1, 50, null, query, allow);
            long statements = statistics.getPrepareStatementCount() - before;
            assertThat(page.items())
                .hasSize(expectedItems)
                .allSatisfy(ticket -> assertThat(ticket.customFields()).containsKey("countScore"));
            return statements;
        } finally {
            statistics.setStatisticsEnabled(enabled);
        }
    }

    private UUID createType(String key, List<TicketFieldSpec> fields) {
        return this.ticketTypes.create(OWNER, key, key, fields).id();
    }

    private QueryPredicate<TicketInfo> compile(QueryFieldContext context, @Nullable String source) {
        return (QueryPredicate<TicketInfo>) new FilterByCompiler().compile(this.listSchema, context, source);
    }

    private TicketFieldSpec field(String key, String label, TicketFieldType type, boolean required) {
        return new TicketFieldSpec(
            this.fieldService.create(OWNER, key, Map.of("en", label), type).id(),
            null,
            required,
            Map.of()
        );
    }

    private UUID insertUser(String username) {
        UUID id = UUID.randomUUID();
        this.jdbc.update(
            "INSERT INTO users (id, username, first_name, last_name, status) VALUES (?, ?, 'Ticket', 'Actor', 'ACTIVE')",
            id,
            username + '-' + id
        );
        return id;
    }
}
