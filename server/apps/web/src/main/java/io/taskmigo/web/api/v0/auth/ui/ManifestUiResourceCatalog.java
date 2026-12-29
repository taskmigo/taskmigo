package io.taskmigo.web.api.v0.auth.ui;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.ui.UiContext;
import io.taskmigo.authorization.ui.UiResource;
import io.taskmigo.authorization.ui.UiResourceFamily;
import io.taskmigo.authorization.ui.UiResourcePattern;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/// Reads the parts that the client declares from the manifest that its build writes, and adds one part for each custom
/// Field of an Organization.
@Component
class ManifestUiResourceCatalog implements UiResourceCatalog {

    private final String version;
    private final List<UiResource> fixed;
    private final List<UiResourceFamily> families;
    private final TicketFieldService fields;
    private final OrganizationService organizations;

    ManifestUiResourceCatalog(
        JsonMapper mapper,
        @Value("classpath:ui/ui-resources.json") Resource manifest,
        TicketFieldService fields,
        OrganizationService organizations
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
        this.organizations = organizations;
    }

    @Override
    public String version() {
        return this.version;
    }

    @Override
    public List<UiResource> resources(AccessScope accessScope) {
        return switch (accessScope.type()) {
            case INSTANCE -> this.fixedIn(UiContext.INSTANCE).toList();
            case ORGANIZATION -> Stream.concat(
                this.fixedIn(UiContext.ORGANIZATION),
                this.members(accessScope.id()).stream()
            ).toList();
            // No screen is about a Project yet.
            case PROJECT -> List.of();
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
        return this.organizationsWhere(applicability)
            .stream()
            .anyMatch(organizationId ->
                this.members(organizationId)
                    .stream()
                    .anyMatch(member -> pattern.matches(member.id()))
            );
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

    /// Returns where the screens are on which a Statement with this applicability is decided. No screen is about a
    /// Project yet, so a Statement of Projects is matched against every part, as is one that applies everywhere.
    private static Set<UiContext> contextsOf(Applicability applicability) {
        AccessScope only = applicability.scope();
        AccessScope.Type type = only == null ? applicability.scopeType() : only.type();
        if (type == null || type == AccessScope.Type.PROJECT) {
            return EnumSet.allOf(UiContext.class);
        }
        return EnumSet.of(type == AccessScope.Type.INSTANCE ? UiContext.INSTANCE : UiContext.ORGANIZATION);
    }

    private Stream<UiResource> fixedIn(UiContext context) {
        return this.fixed.stream().filter(resource -> resource.context() == context);
    }

    private List<UiResource> members(UUID organizationId) {
        List<String> keys = this.fields
            .list(OwnershipContext.organization(organizationId))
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

    private List<UUID> organizationsWhere(Applicability applicability) {
        AccessScope only = applicability.scope();
        if (only != null) {
            return only.type() == AccessScope.Type.ORGANIZATION ? List.of(only.id()) : List.of();
        }
        if (applicability.scopeType() == null || applicability.scopeType() == AccessScope.Type.ORGANIZATION) {
            return this.organizations.list().stream().map(OrganizationInfo::id).toList();
        }
        return List.of();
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
