package io.taskmigo.authorization.provisioning.application.service;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AccessScopeAudit;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.provisioning.AuthorizationProvisioningException;
import io.taskmigo.authorization.provisioning.AuthorizationProvisioningResult;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.authorization.role.application.RoleHierarchyRepository;
import io.taskmigo.authorization.role.application.internal.RoleCommandService;
import io.taskmigo.authorization.role.application.internal.RoleMutationResult;
import io.taskmigo.authorization.role.domain.Role;
import io.taskmigo.authorization.role.domain.RoleRuleViolation;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.authorization.statement.application.internal.StatementCommandService;
import io.taskmigo.authorization.statement.application.internal.StatementMutationResult;
import io.taskmigo.authorization.statement.domain.Statement;
import io.taskmigo.authorization.statement.domain.StatementRuleViolation;
import io.taskmigo.authorization.statement.domain.StatementTarget;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Reconciles managed Access Control state through canonical Role and Statement application ports.
@Transactional
public class DefaultAuthorizationProvisioningService implements AuthorizationProvisioningService {

    private final RoleCommandService roleCommands;
    private final RoleHierarchyRepository roleHierarchies;
    private final StatementService statementService;
    private final StatementCommandService statementCommands;
    private final AuditRecorder audits;

    public DefaultAuthorizationProvisioningService(
        RoleCommandService roleCommands,
        RoleHierarchyRepository roleHierarchies,
        StatementService statementService,
        StatementCommandService statementCommands,
        AuditRecorder audits
    ) {
        this.roleCommands = roleCommands;
        this.roleHierarchies = roleHierarchies;
        this.statementService = statementService;
        this.statementCommands = statementCommands;
        this.audits = audits;
    }

    @Override
    public AuthorizationProvisioningResult<UUID> reconcileStatement(
        AccessScope accessScope,
        StatementDefinition definition
    ) {
        return this.reconcileStatementInTransaction(accessScope, definition);
    }

    @Override
    public AuthorizationProvisioningResult<UUID> reconcileRole(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        Collection<UUID> statementIds
    ) {
        return this.reconcileRoleInTransaction(accessScope, code, displayName, description, statementIds);
    }

    @Transactional(readOnly = true)
    @Override
    public UUID requireStatement(AccessScope accessScope, String code) {
        return this.requireStatementInTransaction(accessScope, code);
    }

    @Transactional(readOnly = true)
    @Override
    public UUID requireRole(AccessScope accessScope, String code) {
        return this.requireRoleInTransaction(accessScope, code);
    }

    @Override
    public boolean deleteStatement(AccessScope accessScope, String code) {
        return this.deleteStatementInTransaction(accessScope, code);
    }

    @Override
    public boolean deleteRole(AccessScope accessScope, String code) {
        return this.deleteRoleInTransaction(accessScope, code);
    }

    private AuthorizationProvisioningResult<UUID> reconcileStatementInTransaction(
        AccessScope accessScope,
        StatementDefinition definition
    ) {
        Statement before = this.statementCommands.findByCode(accessScope, definition.code()).orElse(null);
        String previousDescription = before == null ? null : before.description();
        Effect previousEffect = before == null ? null : before.effect();
        Scope previousScope = before == null ? null : before.scope();
        StatementTarget previousTarget = before == null ? null : before.target();
        Applicability previousAppliesTo = before == null ? null : before.applicability();
        String previousPolicy = before == null ? null : before.policy().source();
        StatementMutationResult mutation;
        try {
            mutation = this.statementCommands.reconcileManaged(accessScope, definition);
        } catch (StatementRuleViolation exception) {
            throw invalidInput(exception);
        }

        if (mutation.created() || mutation.changed()) {
            this.audits.record(
                "statement",
                mutation.id(),
                mutation.created() ? AuditOperation.CREATE : AuditOperation.UPDATE,
                () -> {
                    Statement after = this.statementCommands.findByCode(accessScope, definition.code()).orElseThrow();
                    AuditChanges changes = AuditChanges.builder();
                    if (mutation.created()) {
                        changes.add(AuditChange.visible("code", null, after.code().value()));
                    }
                    List<AuditChange> recorded = changes
                        .changed("description", previousDescription, after.description())
                        .changed("effect", previousEffect, after.effect())
                        .changed("scope", previousScope, after.scope())
                        .changed("method", method(previousTarget), method(after.target()))
                        .changed("path", path(previousTarget), path(after.target()))
                        .changed("resource", resource(previousTarget), resource(after.target()))
                        .sensitiveChanged("policy", previousPolicy, after.policy().source())
                        .changed("applicability", text(previousAppliesTo), text(after.applicability()))
                        .build();
                    return AccessScopeAudit.with(accessScope, recorded);
                }
            );
        }
        return new AuthorizationProvisioningResult<>(
            mutation.id(),
            provisioningChange(mutation.created(), mutation.changed())
        );
    }

    private static @Nullable String method(@Nullable StatementTarget target) {
        return target instanceof StatementTarget.Api api ? api.method() : null;
    }

    private static @Nullable String path(@Nullable StatementTarget target) {
        return target instanceof StatementTarget.Api api ? api.path() : null;
    }

    private static @Nullable String resource(@Nullable StatementTarget target) {
        return target instanceof StatementTarget.Ui ui ? ui.resource() : null;
    }

    private AuthorizationProvisioningResult<UUID> reconcileRoleInTransaction(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        Collection<UUID> statementIds
    ) {
        Set<UUID> requestedIds = Set.copyOf(statementIds);
        this.statementService.requireStatements(accessScope, requestedIds);

        Role before = this.roleCommands.findByCode(accessScope, code).orElse(null);
        String previousName = before == null ? null : before.profile().displayName();
        String previousDescription = before == null ? null : before.profile().description();
        Set<UUID> previousStatements = before == null ? Set.of() : Set.copyOf(before.statementIds());
        RoleMutationResult mutation;
        try {
            mutation = this.roleCommands.reconcileManaged(accessScope, code, displayName, description, requestedIds);
        } catch (RoleRuleViolation exception) {
            throw invalidInput(exception);
        }
        if (mutation.created()) {
            this.roleHierarchies.synchronize(this.roleHierarchies.loadForMutation(accessScope));
        }
        if (mutation.created() || mutation.changed()) {
            this.audits.record(
                "role",
                mutation.id(),
                mutation.created() ? AuditOperation.CREATE : AuditOperation.UPDATE,
                () -> {
                    Role after = this.roleCommands.findByCode(accessScope, code).orElseThrow();
                    AuditChanges changes = AuditChanges.builder();
                    if (mutation.created()) {
                        changes.add(AuditChange.visible("code", null, after.code().value()));
                    }
                    List<AuditChange> recorded = changes
                        .changed("displayName", previousName, after.profile().displayName())
                        .changed("description", previousDescription, after.profile().description())
                        .changed("statementIds", sorted(previousStatements), sorted(after.statementIds()))
                        .build();
                    return AccessScopeAudit.with(accessScope, recorded);
                }
            );
        }
        return new AuthorizationProvisioningResult<>(
            mutation.id(),
            provisioningChange(mutation.created(), mutation.changed())
        );
    }

    private UUID requireStatementInTransaction(AccessScope accessScope, String code) {
        try {
            return this.statementCommands
                .findByCode(accessScope, code)
                .map(Statement::id)
                .orElseThrow(() ->
                    new AuthorizationProvisioningException("Managed authorization Statement does not exist: " + code)
                );
        } catch (StatementRuleViolation exception) {
            throw invalidInput(exception);
        }
    }

    private UUID requireRoleInTransaction(AccessScope accessScope, String code) {
        try {
            return this.roleCommands
                .findByCode(accessScope, code)
                .map(Role::id)
                .orElseThrow(() ->
                    new AuthorizationProvisioningException("Managed authorization Role does not exist: " + code)
                );
        } catch (RoleRuleViolation exception) {
            throw invalidInput(exception);
        }
    }

    private boolean deleteStatementInTransaction(AccessScope accessScope, String code) {
        Statement existing;
        try {
            existing = this.statementCommands.findByCode(accessScope, code).orElse(null);
        } catch (StatementRuleViolation exception) {
            throw invalidInput(exception);
        }
        if (existing == null) {
            return false;
        }
        this.statementCommands.delete(existing);
        this.audits.record("statement", existing.id(), AuditOperation.DELETE, () ->
            AccessScopeAudit.with(accessScope, List.of(AuditChange.visible("code", existing.code().value(), null)))
        );
        return true;
    }

    private boolean deleteRoleInTransaction(AccessScope accessScope, String code) {
        Role existing;
        try {
            existing = this.roleCommands.findByCode(accessScope, code).orElse(null);
        } catch (RoleRuleViolation exception) {
            throw invalidInput(exception);
        }
        if (existing == null) {
            return false;
        }
        this.roleCommands.delete(existing);
        this.audits.record("role", existing.id(), AuditOperation.DELETE, () ->
            AccessScopeAudit.with(accessScope, List.of(AuditChange.visible("code", existing.code().value(), null)))
        );
        return true;
    }

    private static @Nullable String text(@Nullable Applicability applicability) {
        return applicability == null ? null : applicability.toString();
    }

    private static List<String> sorted(Collection<UUID> values) {
        return values.stream().map(UUID::toString).sorted().toList();
    }

    private static AuthorizationProvisioningResult.Change provisioningChange(boolean created, boolean changed) {
        return created
            ? AuthorizationProvisioningResult.Change.CREATED
            : changed
              ? AuthorizationProvisioningResult.Change.UPDATED
              : AuthorizationProvisioningResult.Change.UNCHANGED;
    }

    private static AuthorizationException invalidInput(StatementRuleViolation exception) {
        return new AuthorizationException(exception.detail());
    }

    private static AuthorizationException invalidInput(RoleRuleViolation exception) {
        return new AuthorizationException(exception.detail());
    }
}
