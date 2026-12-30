package io.taskmigo.authorization.statement.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.StatementException;
import io.taskmigo.authorization.statement.application.internal.StatementCommandService;
import io.taskmigo.authorization.statement.domain.Statement;
import io.taskmigo.authorization.statement.domain.StatementRuleViolation;
import io.taskmigo.foundation.DomainFailureType;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.NullMarked;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@NullMarked
@Tag("feature/access")
class DefaultStatementServiceUnitTest {

    private final StatementCommandService commands = mock(StatementCommandService.class);
    private final StatementQueryRepository statements = mock(StatementQueryRepository.class);
    private final AuditRecorder audits = mock(AuditRecorder.class);
    private final DefaultStatementService service = new DefaultStatementService(
        this.commands,
        this.statements,
        this.audits
    );

    /**
     * Verifies domain rule violations are translated at the published Statement application boundary.
     *
     * Given: the canonical command path rejects a duplicate Statement code.
     * Expect: the public service reports the existing transport-neutral Authorization bad-request failure.
     */
    @Test
    @DisplayName("translates statement rule violations to authorization failures")
    void shouldTranslateRuleViolationWhenRuntimeCreationFails() {
        // Arrange
        when(
            this.commands.createRuntime(
                AccessScope.INSTANCE,
                new StatementDefinition(
                    "users_read",
                    null,
                    Effect.ALLOW,
                    Scope.REQUEST,
                    "GET",
                    "/users",
                    "return true;"
                )
            )
        ).thenThrow(StatementRuleViolation.duplicateCode());

        // Act + Assert
        assertThatThrownBy(() ->
            this.service.create(
                AccessScope.INSTANCE,
                new StatementDefinition(
                    "users_read",
                    null,
                    Effect.ALLOW,
                    Scope.REQUEST,
                    "GET",
                    "/users",
                    "return true;"
                ),
                _ -> {}
            )
        )
            .isInstanceOf(AuthorizationException.class)
            .hasMessage("Statement code already exists");
    }

    /**
     * Verifies an existing Statement is deleted through the canonical command path.
     *
     * Given: a Statement id that resolves to a canonical Statement aggregate.
     * Expect: the command service receives exactly that Statement for deletion, and the deletion is audited.
     */
    @Test
    @DisplayName("deletes an existing statement through the command service")
    void shouldDeleteStatementWhenStatementExists() {
        // Arrange
        UUID id = UUID.randomUUID();
        Statement statement = mock(Statement.class);
        when(this.commands.findById(AccessScope.INSTANCE, id)).thenReturn(Optional.of(statement));

        // Act
        this.service.deleteStatement(AccessScope.INSTANCE, id);

        // Assert
        verify(this.commands).delete(statement);
        verify(this.audits).record(eq("statement"), eq(id), eq(AuditOperation.DELETE), any());
    }

    /**
     * Verifies missing Statement deletion is reported with the domain not-found category.
     *
     * Given: a Statement id that cannot be resolved by the canonical command path.
     * Expect: deletion fails as NOT_FOUND with the stable Statement-not-found message.
     */
    @Test
    @DisplayName("reports not found when deleting a missing statement")
    void shouldReportNotFoundWhenStatementDoesNotExist() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.commands.findById(AccessScope.INSTANCE, id)).thenReturn(Optional.empty());

        // Act + Assert
        assertThatThrownBy(() -> this.service.deleteStatement(AccessScope.INSTANCE, id)).isInstanceOfSatisfying(
            StatementException.class,
            exception -> {
                assertThat(exception.type()).isEqualTo(DomainFailureType.NOT_FOUND);
                assertThat(exception.getMessage()).isEqualTo("Statement not found");
            }
        );
    }

    /**
     * Verifies Statement existence checks use the read-side repository rather than the mutation aggregate port.
     *
     * Given: a requested Statement id that the projection repository cannot resolve.
     * Expect: role/grant validation receives the existing authorization bad-request failure.
     */
    @Test
    @DisplayName("rejects missing statement ids through query repository")
    void shouldRejectRequiredStatementsWhenQueryRepositoryIsIncomplete() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.statements.containsAll(AccessScope.INSTANCE, Set.of(id))).thenReturn(false);

        // Act + Assert
        assertThatThrownBy(() -> this.service.requireStatements(AccessScope.INSTANCE, Set.of(id)))
            .isInstanceOf(AuthorizationException.class)
            .hasMessage("One or more Statements do not exist");
    }
}
