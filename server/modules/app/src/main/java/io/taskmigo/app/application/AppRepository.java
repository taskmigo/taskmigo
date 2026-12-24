package io.taskmigo.app.application;

import io.taskmigo.app.application.api.AppInfo;
import io.taskmigo.app.application.api.AppPackage;
import io.taskmigo.app.application.api.AppPageInfo;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/// Stores apps, their versions and the codes of the active versions.
public interface AppRepository {
    /// Returns the codes that the predicate lets the caller see, ordered by app and then by page.
    List<VisibleCode> findVisible(ObjectAuthorizationPredicate<AppInfo> authorization);

    /// Tells whether the predicate lets the caller see a code of an app version.
    boolean isVisible(UUID version, String code, ObjectAuthorizationPredicate<AppPageInfo> authorization);

    List<InstalledApp> findActive();

    /// Returns the source of the files with one of the paths, by app version and path.
    Map<UUID, Map<String, String>> findFiles(Set<UUID> versions, Set<String> paths);

    List<BuiltInApp> findBuiltIn();

    /// Installs a built-in app, or replaces the version that is installed.
    void replaceBuiltIn(AppManifest manifest, AppPackage content);

    void delete(String id);

    /// The active version of an app.
    ///
    /// @param manifest the source of the manifest
    record InstalledApp(UUID version, String manifest) {}

    record VisibleCode(InstalledApp app, String code) {}

    /// A built-in app as it is installed now.
    ///
    /// @param content the package that was installed
    record BuiltInApp(String id, String version, AppPackage content) {}
}
