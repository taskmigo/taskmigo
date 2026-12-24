package io.taskmigo.app.application.api;

import java.util.List;
import java.util.Map;

/// Everything the workspace needs to show one page of an app.
///
/// @param title the title in the requested language
/// @param parents the pages that lead to this one, the first one first
/// @param pages the address of each page of the app by its id, with its parameters in braces
/// @param params the values of the parameters in the path
/// @param operations the operations the app may call
/// @param definition the page file; the server does not interpret it
/// @param messages the texts of the app in the requested language, completed with its default language
public record AppPageInfo(
    String app,
    String version,
    String id,
    String title,
    List<Parent> parents,
    Map<String, String> pages,
    Map<String, String> params,
    List<String> operations,
    Map<String, Object> definition,
    Map<String, Object> messages
) {
    /// A page that leads to another one, with its title in the requested language.
    public record Parent(String title, String path) {}
}
