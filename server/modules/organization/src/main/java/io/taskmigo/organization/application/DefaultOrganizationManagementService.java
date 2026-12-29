package io.taskmigo.organization.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.api.OrganizationAccessSetup;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.OrganizationManagementService;
import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.OrganizationHierarchy;
import io.taskmigo.organization.domain.OrganizationKey;
import io.taskmigo.organization.domain.OrganizationRuleViolation;
import io.taskmigo.organization.model.OrganizationInfo;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Objects;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Changes Organizations one at a time across all servers, so that concurrent changes cannot break the hierarchy.
@Transactional
public class DefaultOrganizationManagementService implements OrganizationManagementService {

    private final OrganizationStore organizations;
    private final OrganizationAccessSetup access;
    private final AuditRecorder audits;
    private final Clock clock;

    public DefaultOrganizationManagementService(
        OrganizationStore organizations,
        OrganizationAccessSetup access,
        AuditRecorder audits,
        Clock clock
    ) {
        this.organizations = organizations;
        this.access = access;
        this.audits = audits;
        this.clock = clock;
    }

    @Override
    public OrganizationInfo create(
        @Nullable String key,
        @Nullable String name,
        @Nullable UUID parentId,
        Collection<UUID> administratorIds
    ) {
        return translated(() -> {
            Organization organization = Organization.create(
                UUID.randomUUID(),
                OrganizationKey.of(key),
                name,
                parentId,
                this.now()
            );
            this.organizations.lockHierarchy().requirePlaceForNew(parentId);
            if (this.organizations.findByKey(organization.key()).isPresent()) {
                throw new OrganizationException(
                    DomainFailureType.CONFLICT,
                    "Organization key already exists: " + organization.key().value()
                );
            }
            Organization stored = this.organizations.insert(organization);
            this.audits.record(AUDIT_ENTITY_TYPE, stored.id(), AuditOperation.CREATE, () ->
                AuditChanges.builder()
                    .changed("key", null, stored.key().value())
                    .changed("name", null, stored.name())
                    .changed("parentId", null, text(stored.parentId()))
                    .build()
            );
            this.access.setUp(stored.id(), administratorIds);
            return DefaultOrganizationService.info(stored);
        });
    }

    @Override
    public OrganizationInfo rename(UUID id, @Nullable String name) {
        return this.change(id, (_, organization) -> organization.rename(name));
    }

    @Override
    public OrganizationInfo move(UUID id, @Nullable UUID parentId) {
        return this.change(id, (hierarchy, organization) -> hierarchy.move(organization, parentId));
    }

    @Override
    public OrganizationInfo archive(UUID id) {
        return this.change(id, (hierarchy, organization) ->
            organization.active() ? hierarchy.archive(organization, this.now()) : organization
        );
    }

    @Override
    public OrganizationInfo restore(UUID id) {
        return this.change(id, (hierarchy, organization) ->
            organization.active() ? organization : hierarchy.restore(organization)
        );
    }

    private OrganizationInfo change(UUID id, BiFunction<OrganizationHierarchy, Organization, Organization> change) {
        return translated(() -> {
            OrganizationHierarchy hierarchy = this.organizations.lockHierarchy();
            Organization before = hierarchy.find(id).orElseThrow(OrganizationException::unknown);
            Organization after = change.apply(hierarchy, before);
            if (!after.equals(before)) {
                this.organizations.update(after);
                this.audits.record(AUDIT_ENTITY_TYPE, id, AuditOperation.UPDATE, () ->
                    AuditChanges.builder()
                        .changed("name", before.name(), after.name())
                        .changed("parentId", text(before.parentId()), text(after.parentId()))
                        .changed("status", status(before), status(after))
                        .build()
                );
            }
            return DefaultOrganizationService.info(after);
        });
    }

    private Instant now() {
        return this.clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }

    private static <T> T translated(Supplier<T> change) {
        try {
            return change.get();
        } catch (OrganizationRuleViolation violation) {
            DomainFailureType type = switch (violation.reason()) {
                case REQUIRED, INVALID_KEY, INVALID_NAME, UNKNOWN_PARENT -> DomainFailureType.INVALID_INPUT;
                case INVALID_LIFECYCLE, CONFLICTING_STATE -> DomainFailureType.CONFLICT;
            };
            throw new OrganizationException(type, Objects.requireNonNull(violation.getMessage()), violation);
        }
    }

    private static String status(Organization organization) {
        return organization.active() ? "ACTIVE" : "ARCHIVED";
    }

    private static @Nullable String text(@Nullable UUID id) {
        return id == null ? null : id.toString();
    }
}
