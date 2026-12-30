package io.taskmigo.ticket.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.eav.schema.domain.EavDataType;
import io.taskmigo.eav.schema.domain.LocalizedLabel;
import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.ticket.field.application.TicketFieldRegistry;
import io.taskmigo.ticket.field.application.api.TicketFieldStatus;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/access")
@Tag("feature/search")
@Tag("feature/tickets")
class TicketQueryFieldCatalogUnitTest {

    @Test
    @DisplayName("archived fields remain in the stable registry snapshot")
    void shouldExposeArchivedFields() {
        TicketFieldRegistry registry = mock(TicketFieldRegistry.class);
        UUID fieldId = UUID.randomUUID();
        when(registry.findAll(DefaultOrganization.ID)).thenReturn(
            List.of(
                new TicketFieldRegistry.Entry(
                    fieldId,
                    OwnershipContext.defaultOrganization(),
                    "score",
                    LocalizedLabel.of("Score"),
                    TicketFieldType.NUMBER,
                    TicketFieldStatus.ARCHIVED
                )
            )
        );
        TicketQueryFieldCatalog catalog = new TicketQueryFieldCatalog(registry);
        var global = catalog.fields(catalog.in(AccessScope.organization(DefaultOrganization.ID)));

        assertThat(Objects.requireNonNull(global.get("score")).fieldId()).isEqualTo(fieldId);
        assertThat(Objects.requireNonNull(global.get("score")).dataType()).isEqualTo(EavDataType.NUMBER);
        assertThat(Objects.requireNonNull(global.get("score")).nullable()).isTrue();
    }

    @Test
    @DisplayName("query context captures registry metadata for one operation")
    void shouldCaptureStableSnapshot() {
        TicketFieldRegistry registry = mock(TicketFieldRegistry.class);
        var first = new TicketFieldRegistry.Entry(
            UUID.randomUUID(),
            OwnershipContext.defaultOrganization(),
            "score",
            LocalizedLabel.of("Score"),
            TicketFieldType.NUMBER,
            TicketFieldStatus.ACTIVE
        );
        var second = new TicketFieldRegistry.Entry(
            UUID.randomUUID(),
            OwnershipContext.defaultOrganization(),
            "note",
            LocalizedLabel.of("Note"),
            TicketFieldType.STRING,
            TicketFieldStatus.ACTIVE
        );
        when(registry.findAll(DefaultOrganization.ID)).thenReturn(List.of(first), List.of(first, second));
        TicketQueryFieldCatalog catalog = new TicketQueryFieldCatalog(registry);
        QueryFieldContext snapshot = catalog.in(AccessScope.organization(DefaultOrganization.ID));

        assertThat(catalog.fields(catalog.in(AccessScope.organization(DefaultOrganization.ID)))).containsOnlyKeys(
            "score",
            "note"
        );
        assertThat(catalog.fields(snapshot)).containsOnlyKeys("score");
    }

    /**
     * Verifies that Fields are those of the selected owner.
     *
     * Given: a Field in the default Organization.
     * Expect: the Instance and a context without a snapshot read no registry, and a Project reads only its own.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0034")
    @DisplayName("offers the fields of the selected owner only")
    void shouldOfferOnlyTheFieldsOfTheSelectedOwner() {
        // Arrange
        TicketFieldRegistry registry = mock(TicketFieldRegistry.class);
        TicketQueryFieldCatalog catalog = new TicketQueryFieldCatalog(registry);
        UUID projectId = UUID.randomUUID();

        // Act + Assert
        assertThat(catalog.fields(catalog.in(AccessScope.INSTANCE))).isEmpty();
        assertThat(catalog.fields(QueryFieldContext.empty())).isEmpty();
        verifyNoInteractions(registry);
        assertThat(catalog.fields(catalog.in(AccessScope.project(projectId)))).isEmpty();
        assertThat(catalog.ownerId(catalog.in(AccessScope.project(projectId)))).contains(projectId);
        verify(registry, never()).findAll(DefaultOrganization.ID);
    }
}
