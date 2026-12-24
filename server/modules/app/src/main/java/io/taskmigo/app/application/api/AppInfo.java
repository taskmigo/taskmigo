package io.taskmigo.app.application.api;

import java.util.List;
import org.jspecify.annotations.Nullable;

/// Something in an app that Statements can show or hide, identified by the stable code they read as `object.code`.
///
/// @param links the pages with this code that belong in the navigation
public record AppInfo(String code, List<Link> links) {
    public AppInfo {
        links = List.copyOf(links);
    }

    /// A page in the navigation, with its texts in the requested language.
    public record Link(String label, @Nullable String description, String path, String group, String icon) {}
}
