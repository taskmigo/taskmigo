package io.taskmigo.ticket.type.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import io.taskmigo.eav.schema.application.EavFieldSpec;
import io.taskmigo.eav.schema.application.EavSchemaService;
import io.taskmigo.eav.schema.application.EavSchemaVersionInfo;
import io.taskmigo.eav.schema.domain.EavEnumOption;
import io.taskmigo.eav.schema.domain.EavSchemaStatus;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.field.application.TicketFieldRegistry;
import io.taskmigo.ticket.field.application.TicketFieldServiceImpl;
import io.taskmigo.ticket.field.application.api.TicketFieldException;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldStatus;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import io.taskmigo.ticket.type.application.api.TicketFieldSpec;
import io.taskmigo.ticket.type.application.api.TicketTemplateInfo;
import io.taskmigo.ticket.type.application.api.TicketTemplateStatus;
import io.taskmigo.ticket.type.application.api.TicketTypeException;
import io.taskmigo.ticket.type.application.api.TicketTypeInfo;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.ticket.type.domain.OklchColor;
import io.taskmigo.ticket.type.domain.TicketType;
import io.taskmigo.ticket.type.domain.TicketTypeIcon;
import io.taskmigo.ticket.type.domain.TicketTypeStatus;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/search")
@Tag("feature/ticket-fields")
@Tag("feature/ticket-types")
@Tag("feature/tickets")
class TicketTypeServiceUnitTest {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();

    private static final Instant NOW = Instant.parse("2026-10-16T00:00:00Z");

    private final InMemoryTicketTypeRepository ticketTypes = new InMemoryTicketTypeRepository();
    private final FakeEavSchemaService schemas = new FakeEavSchemaService();
    private final InMemoryFieldRegistry registry = new InMemoryFieldRegistry();
    private final WorkOwnershipService ownership = mock(WorkOwnershipService.class);
    private final TicketFieldService fieldService = new TicketFieldServiceImpl(
        this.registry,
        this.schemas,
        this.ownership
    );
    private final TicketTypeService service = new TicketTypeServiceImpl(
        this.ticketTypes,
        this.schemas,
        this.registry,
        this.ownership,
        Clock.fixed(NOW, ZoneOffset.UTC)
    );

    @Test
    @DisplayName("creates a stable Ticket Type identity and rename preserves its EAV schema ownership")
    void shouldPreserveStableIdentityWhenRenamingTicketType() {
        UUID id = this.service.create(OWNER, "bug", "Bug", List.of()).id();
        UUID schemaDefinitionId = this.ticketTypes
            .findById(OWNER.organizationId(), id)
            .orElseThrow()
            .schemaDefinitionId();

        TicketTypeInfo renamed = this.service.update(OWNER, id, "Defect", TicketTypeStatus.ACTIVE);

        assertThat(renamed.id()).isEqualTo(id);
        assertThat(renamed.key()).isEqualTo("bug");
        assertThat(renamed.name()).isEqualTo("Defect");
        assertThat(this.ticketTypes.findById(OWNER.organizationId(), id).orElseThrow().schemaDefinitionId()).isEqualTo(
            schemaDefinitionId
        );
        assertThat(this.schemas.definitionCount()).isEqualTo(1);
    }

    @Test
    @DisplayName("creates the initial active template and replaces it with an immutable revision")
    void shouldActivateTemplateSnapshots() {
        UUID severityId = this.fieldService
            .create(OWNER, "severity", Map.of("en", "Severity"), TicketFieldType.STRING)
            .id();
        TicketFieldSpec field = new TicketFieldSpec(severityId, null, false, Map.of());
        TicketTypeInfo type = this.service.create(OWNER, "incident", "Incident", List.of(field));
        TicketTemplateInfo first = type.currentTemplate();
        TicketTemplateInfo second = this.service.createTemplate(OWNER, type.id(), first.id(), List.of(field));

        assertThat(first.status()).isEqualTo(TicketTemplateStatus.ACTIVE);
        assertThat(second.status()).isEqualTo(TicketTemplateStatus.ACTIVE);
        assertThat(this.service.getTemplate(OWNER, type.id(), first.id()).status()).isEqualTo(
            TicketTemplateStatus.SUPERSEDED
        );
        assertThat(this.service.get(OWNER, type.id()).currentTemplate().id()).isEqualTo(second.id());
        assertThat(second.fields())
            .singleElement()
            .satisfies(value -> {
                assertThat(value.fieldId()).isEqualTo(severityId);
                assertThat(value.key()).isEqualTo("severity");
                assertThat(value.dataType()).isEqualTo(TicketFieldType.STRING);
            });
        assertThatThrownBy(() ->
            this.service.createTemplate(OWNER, type.id(), first.id(), List.of(field))
        ).isInstanceOfSatisfying(TicketTypeException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.CONFLICT)
        );
    }

    @Test
    @Tag("testcase:TICKETS-TC-0098:k01EPBVO")
    @DisplayName("registration rejects reserved keys")
    void shouldRejectReservedFieldRegistration() {
        for (String reserved : List.of(
            "id",
            "ticketTypeId",
            "templateVersionId",
            "schemaInstanceId",
            "title",
            "status",
            "createdBy",
            "createdAt",
            "updatedAt",
            "version",
            "customFields",
            "const",
            "if",
            "else",
            "return",
            "in",
            "true",
            "false",
            "null",
            "all",
            "any",
            "none",
            "len",
            "contains"
        )) {
            assertThatThrownBy(() ->
                this.fieldService.create(OWNER, reserved, Map.of("en", reserved), TicketFieldType.STRING)
            ).isInstanceOf(TicketFieldException.class);
        }
    }

    @Test
    @DisplayName("registration rejects conflicting field types")
    void shouldRejectConflictingFieldTypeRegistration() {
        this.fieldService.create(OWNER, "severity", Map.of("en", "Severity"), TicketFieldType.STRING);
        assertThatThrownBy(() ->
            this.fieldService.create(OWNER, "severity", Map.of("en", "Severity"), TicketFieldType.NUMBER)
        ).isInstanceOf(TicketFieldException.class);
    }

    @Test
    @DisplayName("archived fields remain in historical snapshots but cannot be attached to a new revision")
    void shouldPreserveHistoryWhenFieldIsArchived() {
        UUID fieldId = this.fieldService
            .create(OWNER, "severity", Map.of("en", "Severity"), TicketFieldType.STRING)
            .id();
        TicketFieldSpec spec = new TicketFieldSpec(fieldId, null, false, Map.of());
        TicketTypeInfo type = this.service.create(OWNER, "incident", "Incident", List.of(spec));
        UUID previous = type.currentTemplate().id();
        this.fieldService.update(OWNER, fieldId, null, TicketFieldStatus.ARCHIVED);

        assertThatThrownBy(() ->
            this.service.createTemplate(OWNER, type.id(), previous, List.of(spec))
        ).isInstanceOfSatisfying(TicketFieldException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.CONFLICT)
        );
        assertThatThrownBy(() ->
            this.service.createTemplate(
                OWNER,
                type.id(),
                previous,
                List.of(new TicketFieldSpec(UUID.randomUUID(), null, false, Map.of()))
            )
        ).isInstanceOf(TicketFieldException.class);
        TicketTemplateInfo next = this.service.createTemplate(OWNER, type.id(), previous, List.of());

        assertThat(this.service.getTemplate(OWNER, type.id(), previous).fields()).hasSize(1);
        assertThat(next.fields()).isEmpty();
        assertThat(this.service.listTemplates(OWNER, type.id()))
            .extracting(TicketTemplateInfo::id)
            .containsExactly(previous, next.id());
    }

    @Tag("testcase:TICKETS-TC-0009:20TAidK5")
    @Test
    @Tag("requirement:TICKET-FIELD-FR-0007")
    @DisplayName("a template copies the registry translations once and keeps them when the registry changes")
    void shouldIsolateTemplateLabelsFromRegistry() {
        UUID fieldId = this.fieldService
            .create(OWNER, "severity", Map.of("en", "Severity", "vi", "Mức độ"), TicketFieldType.STRING)
            .id();
        TicketTypeInfo type = this.service.create(
            OWNER,
            "incident",
            "Incident",
            List.of(new TicketFieldSpec(fieldId, null, false, Map.of()))
        );
        this.fieldService.update(OWNER, fieldId, Map.of("vi", "Độ nghiêm trọng"), null);

        TicketTemplateInfo overridden = this.service.createTemplate(
            OWNER,
            type.id(),
            type.currentTemplate().id(),
            List.of(new TicketFieldSpec(fieldId, Map.of("en", "Impact"), false, Map.of()))
        );

        assertThat(this.service.getTemplate(OWNER, type.id(), type.currentTemplate().id()).fields())
            .singleElement()
            .satisfies(field -> assertThat(field.labels()).isEqualTo(Map.of("en", "Severity", "vi", "Mức độ")));
        assertThat(overridden.fields())
            .singleElement()
            .satisfies(field -> assertThat(field.labels()).isEqualTo(Map.of("en", "Impact")));
        assertThat(this.fieldService.get(OWNER, fieldId).labels()).isEqualTo(
            Map.of("en", "Severity", "vi", "Độ nghiêm trọng")
        );
    }

    @Tag("testcase:TICKETS-TC-0010:MmBU52SS")
    @Test
    @Tag("requirement:TICKET-FIELD-FR-0008")
    @DisplayName("a published ENUM option key returns to a template only as an explicit reuse")
    void shouldReservePublishedOptionKeys() {
        UUID fieldId = this.fieldService.create(OWNER, "priority", Map.of("en", "Priority"), TicketFieldType.ENUM).id();
        TicketTypeInfo type = this.service.create(
            OWNER,
            "incident",
            "Incident",
            List.of(options(fieldId, option("low", "Low"), option("high", "High")))
        );
        TicketTemplateInfo removed = this.service.createTemplate(
            OWNER,
            type.id(),
            type.currentTemplate().id(),
            List.of(options(fieldId, option("low", "Lowest")))
        );
        TicketFieldSpec reassigned = options(fieldId, option("low", "Lowest"), option("high", "Tall"));
        Map<String, Object> reused = new LinkedHashMap<>(option("high", "Urgent"));
        reused.put("reuse", true);
        Map<String, Object> unknown = new LinkedHashMap<>(option("critical", "Critical"));
        unknown.put("reuse", true);

        assertThatThrownBy(() ->
            this.service.createTemplate(OWNER, type.id(), removed.id(), List.of(reassigned))
        ).isInstanceOfSatisfying(TicketTypeException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.CONFLICT)
        );
        assertThatThrownBy(() -> this.service.create(OWNER, "other", "Other", List.of(reassigned))).isInstanceOf(
            TicketTypeException.class
        );
        assertThatThrownBy(() ->
            this.service.createTemplate(OWNER, type.id(), removed.id(), List.of(options(fieldId, unknown)))
        ).isInstanceOfSatisfying(TicketTypeException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.INVALID_INPUT)
        );
        TicketTemplateInfo restored = this.service.createTemplate(
            OWNER,
            type.id(),
            removed.id(),
            List.of(options(fieldId, option("low", "Lowest"), reused))
        );

        assertThat(restored.fields())
            .singleElement()
            .satisfies(field ->
                assertThat(field.constraints()).isEqualTo(
                    Map.of("options", List.of(option("low", "Lowest"), option("high", "Urgent")))
                )
            );
    }

    private static TicketFieldSpec options(UUID fieldId, Object... options) {
        return new TicketFieldSpec(fieldId, null, false, Map.of("options", List.of(options)));
    }

    private static Map<String, Object> option(String key, String label) {
        return Map.of("key", key, "labels", Map.of("en", label));
    }

    /**
     * Verifies that Type appearance remains independent from identity and template lifecycle.
     *
     * Given: a neutral Type and a Type created with a red OKLCH color and BUG.
     * Expect: defaults are present, patching one property preserves the other, and explicit reset,
     * renaming, retirement and template activation do not modify the stable identity.
     */
    @Test
    @DisplayName("should preserve and independently update Ticket Type appearance")
    void shouldPreserveAppearanceWhenMetadataAndTemplateChange() {
        // Arrange
        TicketTypeInfo defaults = this.service.create(OWNER, "default", "Default", List.of());
        TicketTypeInfo type = this.service.create(
            OWNER,
            "visual",
            "Visual",
            List.of(),
            new OklchColor("oklch(0.637 0.237 25.331)"),
            TicketTypeIcon.BUG
        );
        UUID schemaDefinitionId = this.ticketTypes
            .findById(OWNER.organizationId(), type.id())
            .orElseThrow()
            .schemaDefinitionId();

        // Act
        TicketTypeInfo changed = this.service.update(
            OWNER,
            type.id(),
            "Renamed",
            null,
            new OklchColor("oklch(0.623 0.214 259.815)"),
            null
        );
        TicketTemplateInfo next = this.service.createTemplate(OWNER, type.id(), type.currentTemplate().id(), List.of());
        TicketTypeInfo retired = this.service.update(
            OWNER,
            type.id(),
            null,
            TicketTypeStatus.RETIRED,
            null,
            TicketTypeIcon.TICKET
        );

        // Assert
        assertThat(defaults.color()).isEqualTo(OklchColor.NEUTRAL);
        assertThat(defaults.icon()).isEqualTo(TicketTypeIcon.TICKET);
        assertThat(changed.color()).isEqualTo(new OklchColor("oklch(0.623 0.214 259.815)"));
        assertThat(changed.icon()).isEqualTo(TicketTypeIcon.BUG);
        assertThat(retired.color()).isEqualTo(new OklchColor("oklch(0.623 0.214 259.815)"));
        assertThat(retired.icon()).isEqualTo(TicketTypeIcon.TICKET);
        assertThat(retired.id()).isEqualTo(type.id());
        assertThat(retired.key()).isEqualTo("visual");
        assertThat(retired.currentTemplate().id()).isEqualTo(next.id());
        assertThat(
            this.ticketTypes.findById(OWNER.organizationId(), type.id()).orElseThrow().schemaDefinitionId()
        ).isEqualTo(schemaDefinitionId);
    }

    private static final class InMemoryFieldRegistry implements TicketFieldRegistry {

        private final Map<UUID, Entry> fields = new LinkedHashMap<>();

        @Override
        public Optional<Entry> findByKey(UUID ownerId, String key) {
            return this.findAll(ownerId)
                .stream()
                .filter(entry -> entry.key().equals(key))
                .findFirst();
        }

        @Override
        public Optional<Entry> findById(UUID ownerId, UUID id) {
            return Optional.ofNullable(this.fields.get(id)).filter(value -> value.owner().ownerId().equals(ownerId));
        }

        @Override
        public List<Entry> findAll(UUID ownerId) {
            return this.fields
                .values()
                .stream()
                .filter(value -> value.owner().ownerId().equals(ownerId))
                .toList();
        }

        @Override
        public Set<String> findOrganizationKeys() {
            throw new UnsupportedOperationException();
        }

        @Override
        public Set<String> findProjectKeys() {
            throw new UnsupportedOperationException();
        }

        @Override
        public Optional<Entry> lockById(UUID ownerId, UUID id) {
            return this.findById(ownerId, id);
        }

        @Override
        public void insert(Entry entry) {
            if (
                this.findByKey(entry.owner().ownerId(), entry.key()).isPresent() || this.fields.containsKey(entry.id())
            ) {
                throw new IllegalArgumentException("Duplicate field");
            }
            this.fields.put(entry.id(), entry);
        }

        @Override
        public void update(Entry entry) {
            this.fields.put(entry.id(), entry);
        }
    }

    private static final class InMemoryTicketTypeRepository implements TicketTypeRepository {

        private final Map<UUID, TicketType> values = new LinkedHashMap<>();

        @Override
        public List<TicketType> findAllById(UUID ownerId, Collection<UUID> ids) {
            return ids
                .stream()
                .map(id -> this.findById(ownerId, id))
                .flatMap(Optional::stream)
                .toList();
        }

        @Override
        public void save(TicketType ticketType) {
            this.values.put(ticketType.id(), ticketType);
        }

        @Override
        public Optional<TicketType> findById(UUID ownerId, UUID id) {
            return Optional.ofNullable(this.values.get(id)).filter(value -> value.owner().ownerId().equals(ownerId));
        }

        @Override
        public Optional<TicketType> lockById(UUID ownerId, UUID id) {
            return this.findById(ownerId, id);
        }

        @Override
        public Optional<TicketType> lockForCreation(UUID ownerId, UUID id) {
            return this.findById(ownerId, id);
        }

        @Override
        public boolean existsByKey(UUID ownerId, String key) {
            return this.findAll(ownerId)
                .stream()
                .anyMatch(type -> type.key().equals(key));
        }

        @Override
        public List<TicketType> findAll(UUID ownerId) {
            return this.values
                .values()
                .stream()
                .filter(value -> value.owner().ownerId().equals(ownerId))
                .toList();
        }
    }

    private static final class FakeEavSchemaService implements EavSchemaService {

        private final Map<UUID, Definition> definitions = new LinkedHashMap<>();
        private final Map<UUID, EavSchemaVersionInfo> versions = new LinkedHashMap<>();

        int definitionCount() {
            return this.definitions.size();
        }

        @Override
        public List<EavSchemaVersionInfo> versions(Collection<UUID> versionIds) {
            throw new UnsupportedOperationException();
        }

        @Override
        public Map<UUID, List<EavEnumOption>> publishedOptions(Collection<UUID> fieldIds) {
            Map<UUID, List<EavEnumOption>> options = new LinkedHashMap<>();
            this.versions
                .values()
                .stream()
                .filter(version -> version.status() != EavSchemaStatus.DRAFT)
                .flatMap(version -> version.fields().stream())
                .filter(field -> fieldIds.contains(field.fieldId()))
                .forEach(field ->
                    options
                        .computeIfAbsent(field.fieldId(), id -> new ArrayList<>())
                        .addAll(EavEnumOption.from(field.constraints()))
                );
            return options;
        }

        @Override
        public UUID createDefinition(String key, String name) {
            UUID id = UUID.randomUUID();
            this.definitions.put(id, new Definition(id, key, name, null));
            return id;
        }

        @Override
        public EavSchemaVersionInfo createDraft(UUID definitionId) {
            Definition definition = requireDefinition(definitionId);
            UUID currentVersionId = definition.currentVersionId();
            List<EavFieldSpec> fields =
                currentVersionId == null
                    ? List.of()
                    : Objects.requireNonNull(this.versions.get(currentVersionId)).fields();
            long version =
                this.versions
                    .values()
                    .stream()
                    .filter(v -> v.definitionId().equals(definitionId))
                    .count() + 1;
            EavSchemaVersionInfo draft = new EavSchemaVersionInfo(
                UUID.randomUUID(),
                definitionId,
                version,
                EavSchemaStatus.DRAFT,
                fields,
                Optional.empty(),
                Optional.empty()
            );
            this.versions.put(draft.id(), draft);
            return draft;
        }

        @Override
        public EavSchemaVersionInfo replaceDraftFields(UUID definitionId, UUID versionId, List<EavFieldSpec> fields) {
            EavSchemaVersionInfo existing = version(definitionId, versionId);
            if (existing.status() != EavSchemaStatus.DRAFT) {
                throw new IllegalStateException("Only a draft can be edited");
            }
            EavSchemaVersionInfo changed = new EavSchemaVersionInfo(
                existing.id(),
                existing.definitionId(),
                existing.version(),
                existing.status(),
                fields,
                existing.publishedAt(),
                existing.retiredAt()
            );
            this.versions.put(versionId, changed);
            return changed;
        }

        @Override
        public EavSchemaVersionInfo publish(UUID definitionId, UUID versionId) {
            EavSchemaVersionInfo existing = version(definitionId, versionId);
            EavSchemaVersionInfo published = new EavSchemaVersionInfo(
                existing.id(),
                existing.definitionId(),
                existing.version(),
                EavSchemaStatus.PUBLISHED,
                existing.fields(),
                Optional.of(NOW),
                Optional.empty()
            );
            this.versions.put(versionId, published);
            Definition definition = requireDefinition(definitionId);
            this.definitions.put(
                definitionId,
                new Definition(definition.id(), definition.key(), definition.name(), versionId)
            );
            return published;
        }

        @Override
        public EavSchemaVersionInfo retire(UUID definitionId, UUID versionId) {
            EavSchemaVersionInfo existing = version(definitionId, versionId);
            EavSchemaVersionInfo retired = new EavSchemaVersionInfo(
                existing.id(),
                existing.definitionId(),
                existing.version(),
                EavSchemaStatus.RETIRED,
                existing.fields(),
                existing.publishedAt(),
                Optional.of(NOW)
            );
            this.versions.put(versionId, retired);
            Definition definition = requireDefinition(definitionId);
            UUID current = versionId.equals(definition.currentVersionId()) ? null : definition.currentVersionId();
            this.definitions.put(
                definitionId,
                new Definition(definition.id(), definition.key(), definition.name(), current)
            );
            return retired;
        }

        @Override
        public Optional<EavSchemaVersionInfo> current(UUID definitionId) {
            Definition definition = requireDefinition(definitionId);
            return Optional.ofNullable(definition.currentVersionId()).map(this.versions::get);
        }

        @Override
        public List<EavSchemaVersionInfo> currentVersions(Collection<UUID> definitionIds) {
            return definitionIds.stream().map(this::current).flatMap(Optional::stream).toList();
        }

        @Override
        public List<EavSchemaVersionInfo> listVersions(UUID definitionId) {
            requireDefinition(definitionId);
            return this.versions
                .values()
                .stream()
                .filter(version -> version.definitionId().equals(definitionId))
                .sorted(Comparator.comparingLong(EavSchemaVersionInfo::version))
                .toList();
        }

        @Override
        public EavSchemaVersionInfo version(UUID definitionId, UUID versionId) {
            EavSchemaVersionInfo version = this.versions.get(versionId);
            if (version == null || !version.definitionId().equals(definitionId)) {
                throw new IllegalArgumentException("Unknown EAV schema version");
            }
            return version;
        }

        private Definition requireDefinition(UUID id) {
            Definition definition = this.definitions.get(id);
            if (definition == null) {
                throw new IllegalArgumentException("Unknown EAV schema definition");
            }
            return definition;
        }
    }

    private record Definition(UUID id, String key, String name, @Nullable UUID currentVersionId) {}
}
