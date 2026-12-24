package io.taskmigo.app.application;

import io.taskmigo.app.domain.AppManifest;

/// Turns the source of a manifest into a checked manifest.
public interface AppManifestReader {
    /// @throws io.taskmigo.app.domain.AppManifestException when the source is not a valid manifest
    AppManifest read(String source);
}
