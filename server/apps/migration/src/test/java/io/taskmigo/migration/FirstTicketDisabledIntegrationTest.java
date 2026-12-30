package io.taskmigo.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doReturn;

import io.taskmigo.migration.install.ticket.TicketSeedLoader;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.testing.postgres.ResettablePostgresTest;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestConstructor;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

@ResettablePostgresTest
@SpringBootTest(
    properties = {
        "TM_SYSTEM_PASSWORD=integration-password",
        "TM_BROWSER_AUTHENTICATION_ENABLED=false",
        "TM_INIT_FIRST_TICKET=false",
    }
)
@MockitoSpyBean(types = TicketSeedLoader.class)
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@Tag("feature/installation")
@Tag("feature/ticket-fields")
@Tag("feature/ticket-types")
@Tag("feature/tickets")
class FirstTicketDisabledIntegrationTest {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();

    private final MigrationPipeline migration;
    private final TicketSeedLoader seeds;
    private final JdbcTemplate jdbc;
    private final TicketFieldService fields;
    private final TicketTypeService types;

    FirstTicketDisabledIntegrationTest(
        MigrationPipeline migration,
        TicketSeedLoader seeds,
        JdbcTemplate jdbc,
        TicketFieldService fields,
        TicketTypeService types
    ) {
        this.migration = migration;
        this.seeds = seeds;
        this.jdbc = jdbc;
        this.fields = fields;
        this.types = types;
    }

    /**
     * Verifies opting out is an installation-time decision, not a deferred reconciliation.
     *
     * Given: a fresh database installed with the first Ticket disabled.
     * Expect: the shared field and Task template exist, but the example Ticket is absent even after enabling the option.
     */
    @Tag("testcase:WORKSPACE-TC-0023:sFWkmcxZ")
    @Test
    @DisplayName("installs Ticket configuration without the optional example and never backfills the example")
    void shouldSkipFirstTicketWhenDisabled() {
        // Arrange
        assertThat(
            this.jdbc.queryForObject("select count(*) from users where username = 'system'", Long.class)
        ).isEqualTo(1L);
        var field = this.fields.list(OWNER).getFirst();
        var type = this.types.list(OWNER).getFirst();
        assertThat(this.fields.list(OWNER)).containsExactly(field);
        assertThat(this.types.list(OWNER)).containsExactly(type);
        assertThat(field.key()).isEqualTo("description");
        assertThat(type.key()).isEqualTo("task");
        assertThat(type.currentTemplate().fields())
            .singleElement()
            .satisfies(reference -> {
                assertThat(reference.fieldId()).isEqualTo(field.id());
                assertThat(reference.required()).isFalse();
            });
        assertThat(this.jdbc.queryForObject("select count(*) from tickets", Long.class)).isZero();

        // Act
        doReturn(true).when(this.seeds).examplesEnabled();
        this.migration.migrate();

        // Assert
        assertThat(this.jdbc.queryForObject("select count(*) from tickets", Long.class)).isZero();
        assertThat(this.fields.list(OWNER)).containsExactly(field);
        assertThat(this.types.list(OWNER)).containsExactly(type);
    }
}
