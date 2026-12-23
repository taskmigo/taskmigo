package io.taskmigo.eav.schema.application;

import io.taskmigo.eav.schema.domain.EavEnumOption;
import io.taskmigo.eav.schema.domain.EavFieldDefinition;
import io.taskmigo.eav.schema.domain.EavSchemaStatus;
import io.taskmigo.eav.schema.domain.EavSchemaVersion;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Implements versioned EAV schema lifecycle rules.
@Transactional
public class EavSchemaServiceImpl implements EavSchemaService {

    private final EavSchemaRepository repository;
    private final Clock clock;

    public EavSchemaServiceImpl(EavSchemaRepository repository, Clock clock) {
        this.repository = Objects.requireNonNull(repository);
        this.clock = Objects.requireNonNull(clock);
    }

    @Override
    public UUID createDefinition(String key, String name) {
        String normalizedKey = requireNonBlank(key, "EAV schema definition key");
        String normalizedName = requireNonBlank(name, "EAV schema definition name");
        UUID id = UUID.randomUUID();
        this.repository.createDefinition(id, normalizedKey, normalizedName);
        return id;
    }

    @Override
    public EavSchemaVersionInfo createDraft(UUID definitionId) {
        Objects.requireNonNull(definitionId);
        this.repository.lockDefinition(definitionId);
        List<EavFieldSpec> fields = this.repository
            .current(definitionId)
            .map(EavSchemaVersionInfo::fields)
            .orElse(List.of());
        long version = this.repository.nextVersion(definitionId);
        EavSchemaVersionInfo draft = EavSchemaVersionInfo.draft(UUID.randomUUID(), definitionId, version, fields);
        validateFields(draft);
        this.repository.insertVersion(draft);
        return draft;
    }

    @Override
    public EavSchemaVersionInfo replaceDraftFields(UUID definitionId, UUID versionId, List<EavFieldSpec> fields) {
        Objects.requireNonNull(definitionId);
        Objects.requireNonNull(versionId);
        List<EavFieldSpec> replacement = List.copyOf(Objects.requireNonNull(fields));
        this.repository.lockDefinition(definitionId);
        EavSchemaVersionInfo existing = this.requireVersion(definitionId, versionId);
        requireStatus(existing, EavSchemaStatus.DRAFT, "Only a draft schema version can be edited");
        for (EavFieldSpec field : replacement) {
            this.repository.publishedField(definitionId, field.fieldId()).ifPresent(published -> {
                if (!published.key().equals(field.key()) || published.dataType() != field.dataType()) {
                    throw new IllegalArgumentException(
                        "Published EAV field identity cannot change key or data type: " + field.fieldId()
                    );
                }
            });
        }
        EavSchemaVersionInfo changed = new EavSchemaVersionInfo(
            existing.id(),
            existing.definitionId(),
            existing.version(),
            existing.status(),
            replacement,
            existing.publishedAt(),
            existing.retiredAt()
        );
        validateFields(changed);
        this.repository.updateVersion(changed);
        return changed;
    }

    @Override
    public EavSchemaVersionInfo publish(UUID definitionId, UUID versionId) {
        Objects.requireNonNull(definitionId);
        Objects.requireNonNull(versionId);
        this.repository.lockDefinition(definitionId);
        EavSchemaVersionInfo draft = this.requireVersion(definitionId, versionId);
        requireStatus(draft, EavSchemaStatus.DRAFT, "Only a draft schema version can be published");
        validateFields(draft);
        EavSchemaVersionInfo published = new EavSchemaVersionInfo(
            draft.id(),
            draft.definitionId(),
            draft.version(),
            EavSchemaStatus.PUBLISHED,
            draft.fields(),
            Optional.of(this.now()),
            Optional.empty()
        );
        this.repository.updateVersion(published);
        this.repository.setCurrentVersion(definitionId, published.id());
        return published;
    }

    @Override
    public EavSchemaVersionInfo retire(UUID definitionId, UUID versionId) {
        Objects.requireNonNull(definitionId);
        Objects.requireNonNull(versionId);
        this.repository.lockDefinition(definitionId);
        EavSchemaVersionInfo published = this.requireVersion(definitionId, versionId);
        requireStatus(published, EavSchemaStatus.PUBLISHED, "Only a published schema version can be retired");
        EavSchemaVersionInfo retired = new EavSchemaVersionInfo(
            published.id(),
            published.definitionId(),
            published.version(),
            EavSchemaStatus.RETIRED,
            published.fields(),
            published.publishedAt(),
            Optional.of(this.now())
        );
        this.repository.updateVersion(retired);
        if (this.repository.current(definitionId).map(EavSchemaVersionInfo::id).filter(versionId::equals).isPresent()) {
            this.repository.setCurrentVersion(definitionId, null);
        }
        return retired;
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<EavSchemaVersionInfo> current(UUID definitionId) {
        Objects.requireNonNull(definitionId);
        return this.repository.current(definitionId);
    }

    @Transactional(readOnly = true)
    @Override
    public List<EavSchemaVersionInfo> currentVersions(Collection<UUID> definitionIds) {
        return this.repository.currentVersions(List.copyOf(definitionIds));
    }

    @Transactional(readOnly = true)
    @Override
    public List<EavSchemaVersionInfo> listVersions(UUID definitionId) {
        Objects.requireNonNull(definitionId);
        return this.repository.findVersions(definitionId);
    }

    @Transactional(readOnly = true)
    @Override
    public EavSchemaVersionInfo version(UUID definitionId, UUID versionId) {
        Objects.requireNonNull(definitionId);
        Objects.requireNonNull(versionId);
        return this.requireVersion(definitionId, versionId);
    }

    @Transactional(readOnly = true)
    @Override
    public List<EavSchemaVersionInfo> versions(Collection<UUID> versionIds) {
        Set<UUID> requested = Set.copyOf(versionIds);
        List<EavSchemaVersionInfo> found = this.repository.findVersionsByIds(requested);
        if (found.size() != requested.size()) {
            throw new IllegalArgumentException("Unknown EAV schema version");
        }
        return found;
    }

    @Transactional(readOnly = true)
    @Override
    public Map<UUID, List<EavEnumOption>> publishedOptions(Collection<UUID> fieldIds) {
        Map<UUID, List<EavEnumOption>> published = new HashMap<>();
        this.repository.publishedOptions(Set.copyOf(fieldIds)).forEach((fieldId, history) -> {
            Map<String, EavEnumOption> latest = new TreeMap<>();
            history.forEach(option -> latest.put(option.key(), option));
            published.put(fieldId, List.copyOf(latest.values()));
        });
        return Map.copyOf(published);
    }

    private EavSchemaVersionInfo requireVersion(UUID definitionId, UUID versionId) {
        return this.repository
            .findVersion(definitionId, versionId)
            .orElseThrow(() -> new IllegalArgumentException("Unknown EAV schema version"));
    }

    private Instant now() {
        return this.clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }

    private static void validateFields(EavSchemaVersionInfo version) {
        List<EavFieldDefinition> definitions = version.fields().stream().map(EavFieldSpec::toDefinition).toList();
        EavSchemaVersion.draft(version.id(), version.definitionId(), version.version(), definitions);
    }

    private static void requireStatus(EavSchemaVersionInfo version, EavSchemaStatus status, String message) {
        if (version.status() != status) {
            throw new IllegalStateException(message);
        }
    }

    private static String requireNonBlank(String value, String name) {
        Objects.requireNonNull(value);
        if (value.isBlank()) {
            throw new IllegalArgumentException(name + " must not be blank");
        }
        return value;
    }
}
