package io.taskmigo.authorization.ui;

import java.util.List;

/// Protected parts whose names are known only at run time: one for each custom Field of an Organization.
///
/// @param id the name that each member extends with the key of its Field
public record UiResourceFamily(String id, String label, UiContext context, List<String> replaces) {
    public UiResourceFamily {
        replaces = List.copyOf(replaces);
    }
}
