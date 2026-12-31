package io.taskmigo.organization.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.ProjectAccessSetup;
import io.taskmigo.organization.application.api.ProjectManagementService;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.domain.OrganizationRuleViolation;
import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.domain.ProjectKey;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.organization.model.ProjectRole;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.function.UnaryOperator;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Changes Projects. Every change first keeps the acting Organization from being archived, then locks the Project.
@Transactional
public class DefaultProjectManagementService implements ProjectManagementService {

    private final ProjectStore projects;
    private final WorkOwnershipService ownership;
    private final ProjectAccessSetup access;
    private final AuditRecorder audits;
    private final Clock clock;

    public DefaultProjectManagementService(
        ProjectStore projects,
        WorkOwnershipService ownership,
        ProjectAccessSetup access,
        AuditRecorder audits,
        Clock clock
    ) {
        this.projects = projects;
        this.ownership = ownership;
        this.access = access;
        this.audits = audits;
        this.clock = clock;
    }

    @Override
    public ProjectInfo create(
        UUID organizationId,
        @Nullable String key,
        @Nullable String name,
        Collection<UUID> administratorIds
    ) {
        return translated(() -> {
            Project project = Project.create(UUID.randomUUID(), organizationId, ProjectKey.of(key), name, this.now());
            this.ownership.requireWritable(OwnershipContext.organization(organizationId));
            if (this.projects.findByKey(organizationId, project.key()).isPresent()) {
                throw new OrganizationException(
                    DomainFailureType.CONFLICT,
                    "Project key already exists in this Organization: " + project.key().value()
                );
            }
            Project stored = this.projects.insert(project);
            this.audits.record(AUDIT_ENTITY_TYPE, stored.id(), AuditOperation.CREATE, () ->
                AuditChanges.builder()
                    .changed("organizationId", null, stored.organizationId().toString())
                    .changed("key", null, stored.key().value())
                    .changed("name", null, stored.name())
                    .build()
            );
            this.access.setUp(organizationId, stored.id(), administratorIds);
            return DefaultProjectService.info(stored);
        });
    }

    @Override
    public ProjectInfo rename(UUID organizationId, UUID projectId, @Nullable String name) {
        return this.change(organizationId, projectId, project -> project.rename(name));
    }

    @Override
    public ProjectInfo archive(UUID organizationId, UUID projectId) {
        return this.change(organizationId, projectId, project -> project.archive(this.now()));
    }

    @Override
    public ProjectInfo restore(UUID organizationId, UUID projectId) {
        return this.change(organizationId, projectId, Project::restore);
    }

    private ProjectInfo change(UUID organizationId, UUID projectId, UnaryOperator<Project> change) {
        return translated(() -> {
            this.ownership.requireWritable(OwnershipContext.organization(organizationId));
            Project before = this.projects.lockForChange(projectId).orElseThrow(OrganizationException::unknownProject);
            ProjectRole role = this.projects
                .organizations(projectId)
                .role(organizationId)
                .orElseThrow(OrganizationException::unknownProject);
            if (role != ProjectRole.OWNER) {
                throw new OrganizationException(
                    DomainFailureType.CONFLICT,
                    "Only an Organization that owns the Project can change it"
                );
            }
            Project after = change.apply(before);
            if (!after.equals(before)) {
                this.projects.update(after);
                this.audits.record(AUDIT_ENTITY_TYPE, projectId, AuditOperation.UPDATE, () ->
                    AuditChanges.builder()
                        .changed("name", before.name(), after.name())
                        .changed("status", status(before), status(after))
                        .build()
                );
            }
            return DefaultProjectService.info(after);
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

    private static String status(Project project) {
        return project.active() ? "ACTIVE" : "ARCHIVED";
    }
}
