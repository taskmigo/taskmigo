package io.taskmigo.authorization.role.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.role.application.internal.RoleCommandService;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementException;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.foundation.DomainFailureType;
import java.util.List;
import java.util.Map;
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
@Tag("feature/access")
@Tag("feature/audit")
class DefaultRoleAuthorizationServiceUnitTest {

    @Mock
    private RoleCommandService roles;

    @Mock
    private RoleQueryRepository queries;

    @Mock
    private StatementService statements;

    @Mock
    private AccessInventory access;

    @Mock
    private AuditRecorder audits;

    /**
     * Verifies direct Role Statement assignment validates references before mutating the aggregate.
     *
     * Given: duplicate requested Statement ids.
     * Expect: references are validated once as a set, the canonical Role command receives the deduplicated set, and the
     * change is audited.
     */
    @Test
    @DisplayName("validates and replaces direct role statements through canonical command")
    void shouldReplaceDirectStatementsWhenRequestedReferencesExist() {
        // Arrange
        UUID roleId = UUID.randomUUID();
        UUID statementId = UUID.randomUUID();
        when(this.access.ofRole(AccessScope.INSTANCE, roleId)).thenReturn(AccessState.NOTHING);
        when(this.queries.statementIdsByRole(Set.of(roleId))).thenReturn(Map.of(), Map.of(roleId, Set.of(statementId)));
        DefaultRoleAuthorizationService service = new DefaultRoleAuthorizationService(
            this.roles,
            this.queries,
            this.statements,
            this.access,
            this.audits
        );

        // Act
        service.setStatements(AccessScope.INSTANCE, roleId, List.of(statementId, statementId), _ -> {});

        // Assert
        verify(this.statements).requireStatements(AccessScope.INSTANCE, Set.of(statementId));
        verify(this.roles).replaceStatements(AccessScope.INSTANCE, roleId, Set.of(statementId));
        verify(this.audits).record(eq("role"), eq(roleId), eq(AuditOperation.UPDATE), any());
    }

    /// Given: a Role that already has exactly the requested Statements.
    /// Expect: nothing is audited, because nothing changed.
    @Test
    @Tag("requirement:AUDIT-FR-0004")
    @DisplayName("audits nothing when the statements stay the same")
    void shouldNotAuditWhenStatementsStayTheSame() {
        // Arrange
        UUID roleId = UUID.randomUUID();
        UUID statementId = UUID.randomUUID();
        when(this.access.ofRole(AccessScope.INSTANCE, roleId)).thenReturn(AccessState.NOTHING);
        when(this.queries.statementIdsByRole(Set.of(roleId))).thenReturn(Map.of(roleId, Set.of(statementId)));
        DefaultRoleAuthorizationService service = new DefaultRoleAuthorizationService(
            this.roles,
            this.queries,
            this.statements,
            this.access,
            this.audits
        );

        // Act
        service.setStatements(AccessScope.INSTANCE, roleId, List.of(statementId), _ -> {});

        // Assert
        verifyNoInteractions(this.audits);
    }

    /**
     * Verifies a Statement cannot be deleted while a Role that the product installed has it.
     *
     * Given: one Statement that an installed Role has and one that no installed Role has.
     * Expect: the first deletion is refused as a conflict and not carried out, the second one is carried out.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0009")
    @DisplayName("[#690] deletes only a statement that no installed role has")
    void shouldRejectDeletionWhenInstalledRoleHasStatement() {
        // Arrange
        UUID installed = UUID.randomUUID();
        UUID custom = UUID.randomUUID();
        when(this.queries.installedRoleHas(installed)).thenReturn(true);
        when(this.statements.statementsByIds(Set.of(installed))).thenReturn(List.of(statement(installed)));
        when(this.statements.statementsByIds(Set.of(custom))).thenReturn(List.of(statement(custom)));
        when(this.queries.installedRoleHas(custom)).thenReturn(false);
        when(this.access.ofStatement(custom)).thenReturn(AccessState.NOTHING);
        DefaultRoleAuthorizationService service = new DefaultRoleAuthorizationService(
            this.roles,
            this.queries,
            this.statements,
            this.access,
            this.audits
        );

        // Act
        service.deleteStatement(AccessScope.INSTANCE, custom, _ -> {});

        // Assert
        assertThatThrownBy(() ->
            service.deleteStatement(AccessScope.INSTANCE, installed, _ -> {})
        ).isInstanceOfSatisfying(StatementException.class, failure ->
            assertThat(failure.type()).isEqualTo(DomainFailureType.CONFLICT)
        );
        verify(this.statements).deleteStatement(AccessScope.INSTANCE, custom);
        verify(this.statements, never()).deleteStatement(AccessScope.INSTANCE, installed);
    }

    private static StatementInfo statement(UUID id) {
        return new StatementInfo(
            id,
            "any_statement",
            null,
            Effect.ALLOW,
            Scope.REQUEST,
            new TargetInfo(new ApiInfo("GET", "/api/v0/users")),
            "return true;"
        );
    }
}
