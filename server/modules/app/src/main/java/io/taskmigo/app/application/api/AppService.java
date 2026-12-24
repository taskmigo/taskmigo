package io.taskmigo.app.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import java.util.List;

/// Reads the apps that are installed and active.
public interface AppService {
    /// Returns what the predicate lets the caller see, ordered by app and then by page.
    ///
    /// @param authorization the Object Authorization of the list-apps operation
    List<AppInfo> list(ObjectAuthorizationPredicate<AppInfo> authorization);
}
