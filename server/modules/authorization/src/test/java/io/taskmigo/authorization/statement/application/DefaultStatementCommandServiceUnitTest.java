package io.taskmigo.authorization.statement.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.application.internal.StatementMutationResult;
import io.taskmigo.authorization.statement.domain.Statement;
import io.taskmigo.authorization.statement.domain.StatementCode;
import io.taskmigo.authorization.statement.domain.StatementRuleViolation;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;

@Tag("feature/access")
class DefaultStatementCommandServiceUnitTest {

    private final StatementCommandRepository statements = mock(StatementCommandRepository.class);
    private final StatementPolicyValidator policies = mock(StatementPolicyValidator.class);
    private final DefaultStatementCommandService service = new DefaultStatementCommandService(
        this.statements,
        this.policies
    );

    /**
     * Verifies runtime creation stores nothing when authorization could not evaluate the Statement.
     *
     * Given: a structurally valid Statement whose policy the validator rejects.
     * Expect: creation fails with the validator's error and the repository receives no Statement.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0030")
    @DisplayName("[#630] stores nothing when the policy cannot be evaluated")
    void shouldStoreNothingWhenPolicyIsRejected() {
        // Arrange
        when(this.statements.findByCode(AccessScope.INSTANCE, StatementCode.of("users_read"))).thenReturn(
            Optional.empty()
        );
        doThrow(new AuthorizationException("Invalid Statement policy"))
            .when(this.policies)
            .validate(
                Scope.REQUEST,
                "GET",
                "/users",
                "return request.method == ;",
                Applicability.exact(AccessScope.INSTANCE)
            );

        // Act + Assert
        assertThatThrownBy(() ->
            this.service.createRuntime(
                AccessScope.INSTANCE,
                new StatementDefinition(
                    "users_read",
                    null,
                    Effect.ALLOW,
                    Scope.REQUEST,
                    "GET",
                    "/users",
                    "return request.method == ;"
                )
            )
        )
            .isInstanceOf(AuthorizationException.class)
            .hasMessage("Invalid Statement policy");
        verify(this.statements, never()).save(ArgumentMatchers.any());
    }

    /**
     * Verifies runtime creation preserves the uniqueness invariant on stable Statement codes.
     *
     * Given: a canonical Statement code that already exists in the command repository.
     * Expect: creation fails before a second aggregate is persisted.
     */
    @Test
    @DisplayName("rejects duplicate runtime statement codes")
    void shouldRejectRuntimeCreateWhenStatementCodeAlreadyExists() {
        // Arrange
        Statement existing = statement("users_read");
        when(this.statements.findByCode(AccessScope.INSTANCE, StatementCode.of("users_read"))).thenReturn(
            Optional.of(existing)
        );

        // Act + Assert
        assertThatThrownBy(() ->
            this.service.createRuntime(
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
        )
            .isInstanceOf(StatementRuleViolation.class)
            .hasMessage("Statement code already exists");
        verify(this.statements, never()).save(ArgumentMatchers.any());
    }

    /**
     * Verifies managed reconciliation updates the same canonical aggregate used by runtime creation.
     *
     * Given: an existing Statement with the requested code and changed managed fields.
     * Expect: the existing id is retained, the aggregate is saved, and the mutation reports changed.
     */
    @Test
    @DisplayName("updates existing managed statement through canonical command path")
    void shouldUpdateExistingStatementWhenManagedStateChanges() {
        // Arrange
        Statement existing = statement("users_read");
        when(this.statements.findByCode(AccessScope.INSTANCE, StatementCode.of("users_read"))).thenReturn(
            Optional.of(existing)
        );

        // Act
        StatementMutationResult result = this.service.reconcileManaged(
            AccessScope.INSTANCE,
            new StatementDefinition(
                "users_read",
                "changed",
                Effect.DENY,
                Scope.REQUEST,
                "POST",
                "/users",
                "return false;"
            )
        );

        // Assert
        assertThat(result).isEqualTo(new StatementMutationResult(existing.id(), false, true));
        verify(this.statements).save(existing);
    }

    /**
     * Verifies managed reconciliation avoids a persistence write when canonical state is already identical.
     *
     * Given: an existing Statement whose managed fields exactly match the requested state.
     * Expect: the mutation reports unchanged and the repository is not asked to save the aggregate.
     */
    @Test
    @DisplayName("skips persistence when managed statement state is unchanged")
    void shouldSkipSaveWhenManagedStatementStateIsUnchanged() {
        // Arrange
        Statement existing = statement("users_read");
        when(this.statements.findByCode(AccessScope.INSTANCE, StatementCode.of("users_read"))).thenReturn(
            Optional.of(existing)
        );

        // Act
        StatementMutationResult result = this.service.reconcileManaged(
            AccessScope.INSTANCE,
            new StatementDefinition("users_read", null, Effect.ALLOW, Scope.REQUEST, "GET", "/users", "return true;")
        );

        // Assert
        assertThat(result).isEqualTo(new StatementMutationResult(existing.id(), false, false));
        verify(this.statements, never()).save(existing);
    }

    private static Statement statement(String code) {
        return Statement.restore(
            UUID.randomUUID(),
            AccessScope.INSTANCE,
            new StatementDefinition(code, null, Effect.ALLOW, Scope.REQUEST, "GET", "/users", "return true;")
        );
    }
}
