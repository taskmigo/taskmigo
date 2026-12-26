package io.taskmigo.authorization.role.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.role.application.internal.RoleCommandService;
import io.taskmigo.authorization.statement.StatementException;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.foundation.DomainFailureType;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.NullMarked;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@NullMarked
@ExtendWith(MockitoExtension.class)
class DefaultRoleAuthorizationServiceTest {

    @Mock
    private RoleCommandService roles;

    @Mock
    private RoleQueryRepository queries;

    @Mock
    private StatementService statements;

    /**
     * Verifies direct Role Statement assignment validates references before mutating the aggregate.
     *
     * Given: duplicate requested Statement ids.
     * Expect: references are validated once as a set and the canonical Role command receives the deduplicated set.
     */
    @Test
    @DisplayName("validates and replaces direct role statements through canonical command")
    void shouldReplaceDirectStatementsWhenRequestedReferencesExist() {
        // Arrange
        UUID roleId = UUID.randomUUID();
        UUID statementId = UUID.randomUUID();
        DefaultRoleAuthorizationService service = new DefaultRoleAuthorizationService(
            this.roles,
            this.queries,
            this.statements
        );

        // Act
        service.setStatements(roleId, List.of(statementId, statementId));

        // Assert
        verify(this.statements).requireStatements(Set.of(statementId));
        verify(this.roles).replaceStatements(roleId, Set.of(statementId));
    }

    /**
     * Verifies a Statement cannot be deleted while a Role that the product installed has it.
     *
     * Given: one Statement that an installed Role has and one that no installed Role has.
     * Expect: the first deletion is refused as a conflict and not carried out, the second one is carried out.
     */
    @Test
    @Tag("issue:690")
    @Tag("requirement:AUTHORIZATION-FR-0009")
    @DisplayName("deletes only a statement that no installed role has")
    void shouldRejectDeletionWhenInstalledRoleHasStatement() {
        // Arrange
        UUID installed = UUID.randomUUID();
        UUID custom = UUID.randomUUID();
        when(this.queries.installedRoleHas(installed)).thenReturn(true);
        when(this.queries.installedRoleHas(custom)).thenReturn(false);
        DefaultRoleAuthorizationService service = new DefaultRoleAuthorizationService(
            this.roles,
            this.queries,
            this.statements
        );

        // Act
        service.deleteStatement(custom);

        // Assert
        assertThatThrownBy(() -> service.deleteStatement(installed)).isInstanceOfSatisfying(
            StatementException.class,
            failure -> assertThat(failure.type()).isEqualTo(DomainFailureType.CONFLICT)
        );
        verify(this.statements).deleteStatement(custom);
        verify(this.statements, never()).deleteStatement(installed);
    }
}
