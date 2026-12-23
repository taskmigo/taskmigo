package io.taskmigo.eav.value.application;

import io.taskmigo.eav.schema.application.EavFieldSpec;
import io.taskmigo.eav.schema.application.EavSchemaService;
import io.taskmigo.eav.schema.application.EavSchemaVersionInfo;
import io.taskmigo.eav.schema.domain.EavFieldDefinition;
import io.taskmigo.eav.schema.domain.EavSchemaStatus;
import io.taskmigo.eav.schema.domain.EavValue;
import io.taskmigo.eav.schema.domain.EavValueValidator;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Applies schema validation and historical-version pinning for generic EAV instances.
@Transactional
public class EavInstanceServiceImpl implements EavInstanceService {

    private final EavSchemaService schemas;
    private final EavInstanceRepository instances;
    private final EavValueValidator validator;

    public EavInstanceServiceImpl(
        EavSchemaService schemas,
        EavInstanceRepository instances,
        EavValueValidator validator
    ) {
        this.schemas = Objects.requireNonNull(schemas);
        this.instances = Objects.requireNonNull(instances);
        this.validator = Objects.requireNonNull(validator);
    }

    @Override
    public EavInstanceView create(UUID definitionId, UUID versionId, Map<String, ? extends @Nullable Object> values) {
        Objects.requireNonNull(definitionId);
        Objects.requireNonNull(versionId);
        Objects.requireNonNull(values);
        EavSchemaVersionInfo version = this.schemas.version(definitionId, versionId);
        if (version.status() != EavSchemaStatus.PUBLISHED) {
            throw new IllegalStateException("New EAV instances require a published schema version");
        }
        Map<String, EavFieldSpec> fields = fieldsByKey(version);
        rejectUnknownKeys(values, fields);

        Map<UUID, EavValue> normalized = new LinkedHashMap<>();
        for (EavFieldSpec field : version.fields()) {
            this.validator
                .validate(toDefinition(field), values.get(field.key()))
                .ifPresent(value -> normalized.put(field.fieldId(), value));
        }

        EavInstanceState state = new EavInstanceState(UUID.randomUUID(), definitionId, versionId, normalized);
        this.instances.create(state);
        return toView(state, version);
    }

    @Transactional(readOnly = true)
    @Override
    public EavInstanceView get(UUID instanceId) {
        Objects.requireNonNull(instanceId);
        EavInstanceState state = this.requireState(instanceId);
        EavSchemaVersionInfo version = this.schemas.version(state.schemaDefinitionId(), state.schemaVersionId());
        return toView(state, version);
    }

    @Transactional(readOnly = true)
    @Override
    public Map<UUID, EavInstanceView> getAll(Collection<UUID> instanceIds) {
        Set<UUID> requested = Set.copyOf(instanceIds);
        List<EavInstanceState> states = this.instances.findAll(requested);
        if (states.size() != requested.size()) {
            throw new IllegalArgumentException("Unknown EAV instance");
        }
        Map<UUID, EavSchemaVersionInfo> versions = this.schemas
            .versions(states.stream().map(EavInstanceState::schemaVersionId).toList())
            .stream()
            .collect(Collectors.toMap(EavSchemaVersionInfo::id, Function.identity()));
        Map<UUID, EavInstanceView> views = new LinkedHashMap<>();
        for (EavInstanceState state : states) {
            EavSchemaVersionInfo version = Objects.requireNonNull(versions.get(state.schemaVersionId()));
            if (!version.definitionId().equals(state.schemaDefinitionId())) {
                throw new IllegalArgumentException("Unknown EAV schema version");
            }
            views.put(state.id(), toView(state, version));
        }
        return views;
    }

    @Override
    public EavInstancePatchResult patch(UUID instanceId, Map<String, ? extends @Nullable Object> changes) {
        Objects.requireNonNull(instanceId);
        Objects.requireNonNull(changes);
        EavInstanceState current = this.requireState(instanceId);
        EavSchemaVersionInfo version = this.schemas.version(current.schemaDefinitionId(), current.schemaVersionId());
        Map<String, EavFieldSpec> fields = fieldsByKey(version);
        rejectUnknownKeys(changes, fields);

        Map<UUID, EavValue> updated = new LinkedHashMap<>(current.values());
        for (Map.Entry<String, ? extends @Nullable Object> change : changes.entrySet()) {
            EavFieldSpec field = requireField(fields, change.getKey());
            this.validator.validate(toDefinition(field), change.getValue()).ifPresentOrElse(
                value -> {
                    EavValue previous = updated.get(field.fieldId());
                    if (!sameValue(previous, value)) {
                        updated.put(field.fieldId(), value);
                    }
                },
                () -> updated.remove(field.fieldId())
            );
        }

        if (current.values().equals(updated)) {
            return new EavInstancePatchResult(toView(current, version), false);
        }

        EavInstanceState state = new EavInstanceState(
            current.id(),
            current.schemaDefinitionId(),
            current.schemaVersionId(),
            updated
        );
        this.instances.update(state);
        return new EavInstancePatchResult(toView(state, version), true);
    }

    private static boolean sameValue(@Nullable EavValue previous, EavValue next) {
        if (previous instanceof EavValue.NumberValue left && next instanceof EavValue.NumberValue right) {
            return left.value().compareTo(right.value()) == 0;
        }
        return next.equals(previous);
    }

    private EavInstanceState requireState(UUID instanceId) {
        return this.instances.find(instanceId).orElseThrow(() -> new IllegalArgumentException("Unknown EAV instance"));
    }

    private static Map<String, EavFieldSpec> fieldsByKey(EavSchemaVersionInfo version) {
        Map<String, EavFieldSpec> fields = new LinkedHashMap<>();
        for (EavFieldSpec field : version.fields()) {
            fields.put(field.key(), field);
        }
        return fields;
    }

    private static void rejectUnknownKeys(
        Map<String, ? extends @Nullable Object> values,
        Map<String, EavFieldSpec> fields
    ) {
        for (String key : values.keySet()) {
            requireField(fields, key);
        }
    }

    private static EavFieldSpec requireField(Map<String, EavFieldSpec> fields, String key) {
        EavFieldSpec field = fields.get(key);
        if (field == null) {
            throw new IllegalArgumentException("Unknown EAV field key '" + key + "'");
        }
        return field;
    }

    private static EavFieldDefinition toDefinition(EavFieldSpec field) {
        return new EavFieldDefinition(
            field.fieldId(),
            field.key(),
            field.labels(),
            field.dataType(),
            field.required(),
            field.constraints()
        );
    }

    private static EavInstanceView toView(EavInstanceState state, EavSchemaVersionInfo version) {
        Map<String, Object> values = new LinkedHashMap<>();
        for (EavFieldSpec field : version.fields()) {
            EavValue value = state.values().get(field.fieldId());
            if (value != null) {
                values.put(field.key(), rawValue(value));
            }
        }
        return new EavInstanceView(state.id(), state.schemaDefinitionId(), state.schemaVersionId(), values);
    }

    private static Object rawValue(EavValue value) {
        return switch (value) {
            case EavValue.StringValue string -> string.value();
            case EavValue.NumberValue number -> number.value();
            case EavValue.BooleanValue bool -> bool.value();
            case EavValue.DateValue date -> date.value();
            case EavValue.DateTimeValue dateTime -> dateTime.value();
            case EavValue.UuidValue uuid -> uuid.value();
            case EavValue.EnumValue option -> option.value();
            case EavValue.EnumSetValue options -> options.values();
        };
    }
}
