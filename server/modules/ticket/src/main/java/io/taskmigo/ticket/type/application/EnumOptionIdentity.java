package io.taskmigo.ticket.type.application;

import io.taskmigo.eav.schema.application.EavFieldSpec;
import io.taskmigo.eav.schema.application.EavSchemaService;
import io.taskmigo.eav.schema.domain.EavEnumOption;
import io.taskmigo.eav.schema.domain.LocalizedLabel;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.ticket.field.application.TicketFieldRegistry;
import io.taskmigo.ticket.type.application.api.TicketTypeException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/// Keeps every published ENUM option key bound to one logical option of its registered field.
///
/// A key is reserved once any template version of any Ticket Type publishes it. A template that does not already
/// contain the key must state that it reuses the published option; labels are never compared to guess the intent.
final class EnumOptionIdentity {

    private static final String OPTIONS = "options";
    private static final String REUSE = "reuse";
    private static final String LABELS = "labels";

    private final EavSchemaService schemas;

    EnumOptionIdentity(EavSchemaService schemas) {
        this.schemas = schemas;
    }

    /// Checks the requested options against published keys and returns constraints without the reuse markers.
    Map<String, Object> resolve(
        TicketFieldRegistry.Entry field,
        Map<String, Object> constraints,
        @Nullable EavFieldSpec base
    ) {
        if (!(constraints.get(OPTIONS) instanceof Collection<?> requested)) {
            return constraints;
        }
        Set<String> reused = new HashSet<>();
        List<@Nullable Object> options = new ArrayList<>();
        for (Object option : requested) {
            options.add(withEnteredLabels(withoutReuse(option, reused)));
        }
        Map<String, Object> resolved = new HashMap<>(constraints);
        resolved.put(OPTIONS, options);

        Set<String> kept = base == null ? Set.of() : keys(EavEnumOption.from(base.constraints()));
        Set<String> published = this.publishedKeys(field.id());
        for (String key : keys(EavEnumOption.from(resolved))) {
            if (reused.contains(key) && !published.contains(key)) {
                throw new TicketTypeException(
                    DomainFailureType.INVALID_INPUT,
                    "ENUM option key was never published for field " + field.key() + ": " + key
                );
            }
            if (published.contains(key) && !kept.contains(key) && !reused.contains(key)) {
                throw new TicketTypeException(
                    DomainFailureType.CONFLICT,
                    "ENUM option key is already published for field " + field.key() + ": " + key
                );
            }
        }
        return Map.copyOf(resolved);
    }

    private Set<String> publishedKeys(UUID fieldId) {
        return keys(this.schemas.publishedOptions(List.of(fieldId)).getOrDefault(fieldId, List.of()));
    }

    private static @Nullable Object withoutReuse(@Nullable Object option, Set<String> reused) {
        if (!(option instanceof Map<?, ?> declared) || !declared.containsKey(REUSE)) {
            return option;
        }
        if (!(declared.get(REUSE) instanceof Boolean reuse)) {
            throw new IllegalArgumentException("EAV ENUM option reuse must be true or false");
        }
        if (reuse && declared.get("key") instanceof String key) {
            reused.add(key);
        }
        Map<@Nullable Object, @Nullable Object> remaining = new HashMap<>();
        declared.forEach((name, value) -> {
            if (!REUSE.equals(name)) {
                remaining.put(name, value);
            }
        });
        return remaining;
    }

    /// The labels of an option are entered by a person. An option of another shape is left for the schema to refuse.
    private static @Nullable Object withEnteredLabels(@Nullable Object option) {
        if (!(option instanceof Map<?, ?> declared) || !(declared.get(LABELS) instanceof Map<?, ?> labels)) {
            return option;
        }
        Map<String, String> texts = new LinkedHashMap<>();
        for (Map.Entry<?, ?> label : labels.entrySet()) {
            if (!(label.getKey() instanceof String language) || !(label.getValue() instanceof String text)) {
                return option;
            }
            texts.put(language, text);
        }
        Map<@Nullable Object, @Nullable Object> entered = new HashMap<>(declared);
        entered.put(LABELS, LocalizedLabel.entered(texts).values());
        return entered;
    }

    private static Set<String> keys(List<EavEnumOption> options) {
        return options.stream().map(EavEnumOption::key).collect(Collectors.toUnmodifiableSet());
    }
}
