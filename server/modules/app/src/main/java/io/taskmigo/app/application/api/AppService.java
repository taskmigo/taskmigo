package io.taskmigo.app.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import java.util.List;

/// Reads the apps that are installed and active.
///
/// Texts come in the requested language. A missing translation or an unsupported language gives the default language of
/// the app.
public interface AppService {
    /// Returns what the predicate lets the caller see, ordered by app and then by page.
    ///
    /// @param authorization the Object Authorization of the list-apps operation
    List<AppInfo> list(String locale, ObjectAuthorizationPredicate<AppInfo> authorization);

    /// Returns the page at a path of the workspace that the predicate lets the caller see. A page with a fixed path wins
    /// over a page with a parameter.
    ///
    /// @param path the path of the page, for example `/work/tickets/42`
    /// @param authorization the Object Authorization of the read-app-page operation
    /// @throws AppException when the page does not exist or is not visible to the caller
    AppPageInfo page(String path, String locale, ObjectAuthorizationPredicate<AppPageInfo> authorization);
}
