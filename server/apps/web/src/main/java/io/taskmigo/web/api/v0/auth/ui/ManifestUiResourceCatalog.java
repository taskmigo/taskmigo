package io.taskmigo.web.api.v0.auth.ui;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.ui.UiContext;
import io.taskmigo.authorization.ui.UiResource;
import io.taskmigo.authorization.ui.UiResourceFamily;
import io.taskmigo.authorization.ui.UiResourcePattern;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/// Reads the parts that the client declares from the manifest that its build writes, and adds one part for each custom
/// Field of an Organization or a Project.
@Component
class ManifestUiResourceCatalog implements UiResourceCatalog {

    private final String version;
    private final List<UiResource> fixed;
    private final List<UiResourceFamily> families;
    private final TicketFieldService fields;
    private final ProjectService projects;

    ManifestUiResourceCatalog(
        JsonMapper mapper,
        @Value("classpath:ui/ui-resources.json") Resource manifest,
        TicketFieldService fields,
        ProjectService projects
    ) {
        Manifest read = mapper.readValue(content(manifest), Manifest.class);
        this.version = read.version();
        this.fixed = read
            .resources()
            .stream()
            .map(entry -> new UiResource(entry.id(), entry.label(), entry.uiContext(), entry.replaces()))
            .toList();
        this.families = read
            .families()
            .stream()
            .map(entry -> new UiResourceFamily(entry.id(), entry.label(), entry.uiContext(), entry.replaces()))
            .toList();
        this.fields = fields;
        this.projects = projects;
    }

    @Override
    public String version() {
        return this.version;
    }

    @Override
    public List<UiResource> resources(AccessScope accessScope) {
        return switch (accessScope.type()) {
            case INSTANCE -> this.fixedIn(UiContext.INSTANCE).toList();
            case ORGANIZATION -> this.partsWithFields(
                UiContext.ORGANIZATION,
                OwnershipContext.organization(accessScope.id())
            );
            case PROJECT -> this.projects
                .listAmong(List.of(accessScope.id()))
                .stream()
                .findFirst()
                .map(project -> this.partsWithFields(UiContext.PROJECT, owner(project)))
                .orElseGet(List::of);
        };
    }

    @Override
    public List<UiResourceFamily> families() {
        return this.families;
    }

    @Override
    public boolean matchesAny(UiResourcePattern pattern, Applicability applicability) {
        Set<UiContext> decided = contextsOf(applicability);
        if (
            this.fixed
                .stream()
                .anyMatch(resource -> decided.contains(resource.context()) && pattern.matches(resource.id()))
        ) {
            return true;
        }
        // Only a final * of a pattern matches the name *, and it stands for any key, also one not registered yet.
        if (
            this.families
                .stream()
                .anyMatch(family -> decided.contains(family.context()) && pattern.matches(family.id() + ".*"))
        ) {
            return true;
        }
        return this.keysWhere(applicability)
            .stream()
            .anyMatch(key -> this.families.stream().anyMatch(family -> pattern.matches(family.id() + "." + key)));
    }

    @Override
    public Map<String, List<String>> earlierNames() {
        Map<String, List<String>> names = new HashMap<>();
        this.fixed
            .stream()
            .filter(resource -> !resource.replaces().isEmpty())
            .forEach(resource -> names.put(resource.id(), resource.replaces()));
        this.families
            .stream()
            .filter(family -> !family.replaces().isEmpty())
            .forEach(family ->
                names.put(
                    family.id() + ".*",
                    family
                        .replaces()
                        .stream()
                        .map(earlier -> earlier + ".*")
                        .toList()
                )
            );
        return names;
    }

    /// Returns where the screens are on which a Statement with this applicability is decided.
    private static Set<UiContext> contextsOf(Applicability applicability) {
        AccessScope only = applicability.scope();
        AccessScope.Type type = only == null ? applicability.scopeType() : only.type();
        if (type == null) {
            return EnumSet.allOf(UiContext.class);
        }
        return switch (type) {
            case INSTANCE -> EnumSet.of(UiContext.INSTANCE);
            case ORGANIZATION -> EnumSet.of(UiContext.ORGANIZATION, UiContext.WORK);
            case PROJECT -> EnumSet.of(UiContext.PROJECT, UiContext.WORK);
        };
    }

    private List<UiResource> partsWithFields(UiContext context, OwnershipContext owner) {
        return Stream.of(this.fixedIn(context), this.fixedIn(UiContext.WORK), this.members(owner).stream())
            .flatMap(Function.identity())
            .toList();
    }

    private Stream<UiResource> fixedIn(UiContext context) {
        return this.fixed.stream().filter(resource -> resource.context() == context);
    }

    private List<UiResource> members(OwnershipContext owner) {
        List<String> keys = this.fields
            .list(owner)
            .stream()
            .map(field -> field.key())
            .toList();
        return this.families
            .stream()
            .flatMap(family -> keys.stream().map(key -> member(family, key)))
            .toList();
    }

    private static UiResource member(UiResourceFamily family, String key) {
        return new UiResource(
            family.id() + "." + key,
            family.label() + ": " + key,
            family.context(),
            family
                .replaces()
                .stream()
                .map(earlier -> earlier + "." + key)
                .toList()
        );
    }

    /// Returns the keys of the Fields where a Statement with this applicability is decided. The number of reads does not
    /// grow with the number of Organizations or Projects.
    private Set<String> keysWhere(Applicability applicability) {
        AccessScope only = applicability.scope();
        if (only != null) {
            return switch (only.type()) {
                case INSTANCE -> Set.of();
                case ORGANIZATION -> this.keys(OwnershipContext.organization(only.id()));
                case PROJECT -> this.projects
                    .listAmong(List.of(only.id()))
                    .stream()
                    .findFirst()
                    .map(project -> this.keys(owner(project)))
                    .orElseGet(Set::of);
            };
        }
        AccessScope.Type type = applicability.scopeType();
        Set<String> keys = new HashSet<>();
        if (type == null || type == AccessScope.Type.ORGANIZATION) {
            keys.addAll(this.fields.organizationKeys());
        }
        if (type == null || type == AccessScope.Type.PROJECT) {
            keys.addAll(this.fields.projectKeys());
        }
        return keys;
    }

    private Set<String> keys(OwnershipContext owner) {
        return this.fields
            .list(owner)
            .stream()
            .map(field -> field.key())
            .collect(Collectors.toSet());
    }

    private static OwnershipContext owner(ProjectInfo project) {
        return OwnershipContext.project(project.organizationId(), project.id());
    }

    private static String content(Resource manifest) {
        try {
            return manifest.getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }

    private record Manifest(String version, List<Entry> resources, List<Entry> families) {}

    private record Entry(String id, String label, String context, List<String> replaces) {
        UiContext uiContext() {
            return UiContext.valueOf(this.context.toUpperCase(Locale.ROOT));
        }
    }
}
