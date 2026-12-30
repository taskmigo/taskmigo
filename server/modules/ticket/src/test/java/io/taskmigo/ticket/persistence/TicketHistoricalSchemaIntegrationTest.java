package io.taskmigo.ticket.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.testing.postgres.ResettablePostgresTest;
import io.taskmigo.ticket.TicketTestApplication;
import io.taskmigo.ticket.application.api.TicketInfo;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import io.taskmigo.ticket.type.application.api.TicketFieldSpec;
import io.taskmigo.ticket.type.application.api.TicketTemplateInfo;
import io.taskmigo.ticket.type.application.api.TicketTypeException;
import io.taskmigo.ticket.type.application.api.TicketTypeInfo;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.ticket.type.domain.TicketTypeStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.OptimisticLockException;
import jakarta.persistence.RollbackException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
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
@Tag("feature/ticket-types")
@Tag("feature/tickets")
class TicketHistoricalSchemaIntegrationTest {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();

    private static final ObjectAuthorizationPredicate<TicketInfo> ALLOW_ALL = new ObjectAuthorizationPredicate<>() {
        @Override
        public boolean isAlwaysTrue() {
            return true;
        }

        @Override
        public boolean isAlwaysFalse() {
            return false;
        }
    };

    private final TicketTypeService ticketTypes;
    private final TicketFieldService fieldService;
    private final TicketService tickets;
    private final EntityManagerFactory entityManagerFactory;
    private final JdbcTemplate jdbc;

    TicketHistoricalSchemaIntegrationTest(
        TicketTypeService ticketTypes,
        TicketFieldService fieldService,
        TicketService tickets,
        EntityManagerFactory entityManagerFactory,
        JdbcTemplate jdbc
    ) {
        this.ticketTypes = ticketTypes;
        this.fieldService = fieldService;
        this.tickets = tickets;
        this.entityManagerFactory = entityManagerFactory;
        this.jdbc = jdbc;
    }

    @BeforeEach
    void verifyScenarioIsolation() {
        assertThat(this.jdbc.queryForObject("select count(*) from ticket_types", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from ticket_field_registry", Long.class)).isZero();
        assertThat(this.jdbc.queryForObject("select count(*) from tickets", Long.class)).isZero();
    }

    @Test
    @DisplayName("keeps a Ticket pinned to its historical template after a newer template is published")
    void shouldKeepHistoricalTemplateIdentity() {
        UUID actor = insertUser("historical-ticket-actor");
        TicketTypeInfo type = this.ticketTypes.create(
            OWNER,
            "historical",
            "Historical",
            List.of(field("severity", "Severity", TicketFieldType.STRING, false))
        );
        UUID typeId = type.id();
        TicketTemplateInfo v1 = type.currentTemplate();
        UUID ticketId = this.tickets.create(
            OWNER,
            typeId,
            "Legacy",
            "OPEN",
            Map.of("severity", "HIGH"),
            actor,
            v1.id()
        );
        this.ticketTypes.createTemplate(
            OWNER,
            typeId,
            v1.id(),
            List.of(field("impact", "Impact", TicketFieldType.STRING, false))
        );

        TicketInfo historical = this.tickets.read(OWNER, ticketId, ALLOW_ALL, QueryFieldContext.empty());

        assertThat(historical.templateVersionId()).isEqualTo(v1.id());
        assertThat(historical.customFields()).containsEntry("severity", "HIGH").doesNotContainKey("impact");
    }

    @Test
    @DisplayName("refuses new Ticket creation after its Ticket Type is retired")
    void shouldRejectCreationForRetiredTicketType() {
        UUID actor = insertUser("retired-ticket-actor");
        UUID typeId = this.ticketTypes.create(OWNER, "retired", "Retired", List.of()).id();
        this.ticketTypes.update(OWNER, typeId, "Retired", TicketTypeStatus.RETIRED);

        assertThatThrownBy(() ->
            this.tickets.create(OWNER, typeId, "No longer allowed", "OPEN", Map.of(), actor, null)
        ).isInstanceOfSatisfying(TicketTypeException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.CONFLICT)
        );
    }

    @Test
    @DisplayName("detects concurrent Ticket updates through JPA optimistic locking")
    void shouldDetectOptimisticLockConflict() {
        UUID actor = insertUser("optimistic-ticket-actor");
        UUID typeId = this.ticketTypes.create(OWNER, "optimistic", "Optimistic", List.of()).id();
        UUID ticketId = this.tickets.create(OWNER, typeId, "Original", "OPEN", Map.of(), actor, null);

        EntityManager first = this.entityManagerFactory.createEntityManager();
        EntityManager second = this.entityManagerFactory.createEntityManager();
        try {
            first.getTransaction().begin();
            second.getTransaction().begin();
            TicketEntity firstCopy = first.find(TicketEntity.class, ticketId);
            TicketEntity secondCopy = second.find(TicketEntity.class, ticketId);
            Instant now = Instant.now();
            firstCopy.updateCommonFields("First writer", "OPEN", now);
            secondCopy.updateCommonFields("Second writer", "OPEN", now.plusMillis(1));

            first.getTransaction().commit();

            assertThatThrownBy(() -> second.getTransaction().commit()).isInstanceOfAny(
                RollbackException.class,
                OptimisticLockException.class
            );
        } finally {
            if (first.getTransaction().isActive()) {
                first.getTransaction().rollback();
            }
            if (second.getTransaction().isActive()) {
                second.getTransaction().rollback();
            }
            first.close();
            second.close();
        }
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
            username
        );
        return id;
    }
}
