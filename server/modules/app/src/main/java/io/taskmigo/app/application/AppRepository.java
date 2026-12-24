package io.taskmigo.app.application;

import io.taskmigo.app.application.api.AppInfo;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import java.util.List;

/// Stores apps, their versions and the codes of the active versions.
public interface AppRepository {
    List<AppInfo> listActive(ObjectAuthorizationPredicate<AppInfo> authorization);

    List<BuiltInApp> findBuiltIn();

    /// Installs a built-in app, or replaces the version that is installed.
    void replaceBuiltIn(AppManifest manifest, String source);

    void delete(String id);

    /// A built-in app as it is installed now.
    ///
    /// @param manifest the manifest source that was installed
    record BuiltInApp(String id, String version, String manifest) {}
}
