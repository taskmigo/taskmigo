package io.taskmigo.app.application.api;

import java.util.Map;

/// The files of an app as they are written in its package.
///
/// @param manifest the source of `manifest.yaml`
/// @param files the source of every other file by its path in the package, for example `pages/roles.yaml`
public record AppPackage(String manifest, Map<String, String> files) {
    public AppPackage {
        files = Map.copyOf(files);
    }
}
