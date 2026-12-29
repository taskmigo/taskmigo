package io.taskmigo.authorization.ui;

import java.util.List;

/// One protected part of the user interface.
///
/// @param id the stable name that Statements target
/// @param replaces earlier names of the part, whose Deny still hides it
public record UiResource(String id, String label, UiContext context, List<String> replaces) {
    public UiResource {
        replaces = List.copyOf(replaces);
    }
}
