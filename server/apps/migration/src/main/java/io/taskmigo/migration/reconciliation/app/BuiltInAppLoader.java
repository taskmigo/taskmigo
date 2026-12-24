package io.taskmigo.migration.reconciliation.app;

import io.taskmigo.app.application.api.AppPackage;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

/// Loads the packages of the apps that come with the product. Every directory below `apps` is one app.
@Component
public class BuiltInAppLoader {

    private static final String ROOT = "migration/reconciliation/apps/";
    private static final String MANIFEST = "manifest.yaml";

    /// Returns the package of every built-in app, ordered by directory name.
    public List<AppPackage> load() {
        try {
            Map<String, Map<String, String>> apps = new TreeMap<>();
            for (Resource file : new PathMatchingResourcePatternResolver().getResources(
                "classpath:" + ROOT + "*/**/*.yaml"
            )) {
                String location = file.getURL().getPath();
                String path = location.substring(location.lastIndexOf(ROOT) + ROOT.length());
                int separator = path.indexOf('/');
                apps.computeIfAbsent(path.substring(0, separator), app -> new TreeMap<>()).put(
                    path.substring(separator + 1),
                    file.getContentAsString(StandardCharsets.UTF_8)
                );
            }
            return apps.entrySet().stream().map(BuiltInAppLoader::toPackage).toList();
        } catch (IOException exception) {
            throw new UncheckedIOException("Unable to load the built-in apps", exception);
        }
    }

    private static AppPackage toPackage(Map.Entry<String, Map<String, String>> app) {
        Map<String, String> files = app.getValue();
        String manifest = files.remove(MANIFEST);
        if (manifest == null) {
            throw new IllegalStateException("Built-in app " + app.getKey() + " has no " + MANIFEST);
        }
        return new AppPackage(manifest, files);
    }
}
