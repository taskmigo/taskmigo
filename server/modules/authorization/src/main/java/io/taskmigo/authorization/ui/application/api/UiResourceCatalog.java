package io.taskmigo.authorization.ui.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.ui.UiResource;
import io.taskmigo.authorization.ui.UiResourceFamily;
import io.taskmigo.authorization.ui.UiResourcePattern;
import java.util.List;
import java.util.Map;

/// Lists the protected parts of the user interface that exist.
public interface UiResourceCatalog {
    /// The catalog of an application that serves no user interface: it has no part, so no UI target matches.
    UiResourceCatalog NONE = new UiResourceCatalog() {
        @Override
        public String version() {
            return "";
        }

        @Override
        public List<UiResource> resources(AccessScope accessScope) {
            return List.of();
        }

        @Override
        public List<UiResourceFamily> families() {
            return List.of();
        }

        @Override
        public boolean matchesAny(UiResourcePattern pattern, Applicability applicability) {
            return false;
        }

        @Override
        public Map<String, List<String>> earlierNames() {
            return Map.of();
        }
    };

    /// Returns a value that changes when the declared parts change.
    String version();

    /// Returns the parts that are decided in the access scope, one for each family member there among them.
    List<UiResource> resources(AccessScope accessScope);

    List<UiResourceFamily> families();

    /// Returns whether the name belongs to a family, so it carries the key of a custom Field.
    default boolean isFamilyMember(String id) {
        return this.families()
            .stream()
            .anyMatch(family -> id.startsWith(family.id() + "."));
    }

    /// Returns whether the pattern can name a part where a Statement with this applicability counts.
    boolean matchesAny(UiResourcePattern pattern, Applicability applicability);

    /// Returns each renamed part with its earlier names, a family as one pattern of all its members.
    Map<String, List<String>> earlierNames();
}
