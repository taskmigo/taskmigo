package io.taskmigo.authorization.role.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AccessScopeAudit;
import io.taskmigo.authorization.delegation.AccessChange;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.role.RoleException;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleManagementService;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.role.application.internal.RoleCommandService;
import io.taskmigo.authorization.role.domain.Role;
import io.taskmigo.authorization.role.domain.RoleProfile;
import io.taskmigo.authorization.role.domain.RoleRuleViolation;
import io.taskmigo.authorization.statement.application.api.StatementService;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates audited Role changes requested by people as one application transaction each.
@Transactional
public class RoleManagementApplicationService implements RoleManagementService {

    private static final String ENTITY_TYPE = "role";

    private final RoleService roles;
    private final RoleQueryRepository queries;
    private final RoleCommandService commands;
    private final StatementService statements;
    private final AccessInventory access;
    private final AuditRecorder audits;

    public RoleManagementApplicationService(
        RoleService roles,
        RoleQueryRepository queries,
        RoleCommandService commands,
        StatementService statements,
        AccessInventory access,
        AuditRecorder audits
    ) {
        this.roles = roles;
        this.queries = queries;
        this.commands = commands;
        this.statements = statements;
        this.access = access;
        this.audits = audits;
    }

    @Override
    public UUID create(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childRoleIds,
        @Nullable Collection<UUID> statementIds,
        AccessDelegation delegation
    ) {
        this.access.lock(accessScope);
        Set<UUID> requestedStatements = statementIds == null ? Set.of() : Set.copyOf(statementIds);
        this.statements.requireStatements(accessScope, requestedStatements);
        UUID id = this.roles.createRole(accessScope, code, displayName, blankToNull(description), childRoleIds);
        this.commands.replaceStatements(accessScope, id, requestedStatements);
        delegation.require(new AccessChange(accessScope, AccessState.NOTHING, this.access.ofRole(accessScope, id)));
        this.audits.record(ENTITY_TYPE, id, AuditOperation.CREATE, () -> {
            RoleInfo created = this.queries.findByIds(Set.of(id)).getFirst();
            return AccessScopeAudit.with(
                accessScope,
                AuditChanges.builder()
                    .changed("code", null, created.code())
                    .changed("displayName", null, created.displayName())
                    .changed("description", null, created.description())
                    .changed("roleIds", List.of(), ordered(childRoleIds == null ? Set.of() : childRoleIds))
                    .changed("statementIds", List.of(), ordered(requestedStatements))
                    .build()
            );
        });
        return id;
    }

    @Override
    public void update(
        AccessScope accessScope,
        UUID roleId,
        ObjectAuthorizationPredicate<RoleInfo> authorization,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childRoleIds,
        @Nullable Collection<UUID> statementIds,
        AccessDelegation delegation
    ) {
        this.access.lock(accessScope);
        Role role = this.queries.findForUpdate(accessScope, roleId, authorization).orElseThrow(this::notFound);
        if (statementIds != null) {
            this.statements.requireStatements(accessScope, statementIds);
        }

        AccessState before = this.access.ofRole(accessScope, roleId);
        AuditChanges changes = AuditChanges.builder();
        this.updateRole(role, displayName, description, statementIds, changes);
        if (childRoleIds != null) {
            this.updateChildren(accessScope, roleId, Set.copyOf(childRoleIds), changes);
        }

        List<AuditChange> recorded = changes.build();
        if (!recorded.isEmpty()) {
            delegation.require(new AccessChange(accessScope, before, this.access.ofRole(accessScope, roleId)));
            this.audits.record(ENTITY_TYPE, roleId, AuditOperation.UPDATE, () ->
                AccessScopeAudit.with(accessScope, recorded)
            );
        }
    }

    @Override
    public void delete(
        AccessScope accessScope,
        UUID roleId,
        ObjectAuthorizationPredicate<RoleInfo> authorization,
        AccessDelegation delegation
    ) {
        this.access.lock(accessScope);
        Role role = this.queries.findForDelete(accessScope, roleId, authorization).orElseThrow(this::notFound);
        try {
            role.requireChangeable();
        } catch (RoleRuleViolation violation) {
            throw failure(violation);
        }

        AccessState before = this.access.ofRole(accessScope, roleId).including(roleId, role.code().value());
        this.commands.delete(role);
        delegation.require(new AccessChange(accessScope, before, AccessState.NOTHING));
        this.audits.record(ENTITY_TYPE, roleId, AuditOperation.DELETE, () ->
            AccessScopeAudit.with(accessScope, List.of(AuditChange.visible("code", role.code().value(), null)))
        );
    }

    private void updateRole(
        Role role,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> statementIds,
        AuditChanges changes
    ) {
        RoleProfile before = role.profile();
        Set<UUID> previousStatements = role.statementIds();
        boolean changed;
        try {
            changed = role.update(
                displayName == null ? before.displayName() : displayName,
                description == null ? before.description() : blankToNull(description),
                statementIds == null ? previousStatements : statementIds
            );
        } catch (RoleRuleViolation violation) {
            throw failure(violation);
        }
        if (changed) {
            this.commands.save(role);
        }
        changes
            .changed("displayName", before.displayName(), role.profile().displayName())
            .changed("description", before.description(), role.profile().description())
            .changed("statementIds", ordered(previousStatements), ordered(role.statementIds()));
    }

    private void updateChildren(AccessScope accessScope, UUID roleId, Set<UUID> requested, AuditChanges changes) {
        Set<UUID> before = this.queries
            .findByIds(Set.of(roleId))
            .stream()
            .flatMap(role -> role.children().stream())
            .map(RoleInfo::id)
            .collect(Collectors.toSet());
        if (!before.equals(requested)) {
            this.roles.setChildRoles(accessScope, roleId, requested);
        }
        changes.changed("roleIds", ordered(before), ordered(requested));
    }

    private RoleException notFound() {
        return new RoleException(RoleException.Type.NOT_FOUND, "Role not found");
    }

    private static RoleException failure(RoleRuleViolation violation) {
        RoleException.Type type =
            violation.reason() == RoleRuleViolation.Reason.MANAGED
                ? RoleException.Type.CONFLICT
                : RoleException.Type.INVALID_INPUT;
        return new RoleException(type, violation.detail(), violation);
    }

    private static @Nullable String blankToNull(@Nullable String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private static List<String> ordered(Collection<UUID> ids) {
        return ids.stream().distinct().sorted().map(UUID::toString).toList();
    }
}
