package io.taskmigo.app.application;

import io.taskmigo.app.domain.AppManifest;
import java.util.Map;

/// Turns the source of app files into values.
public interface AppSourceReader {
    /// @throws io.taskmigo.app.domain.AppManifestException when the source is not a valid manifest
    AppManifest manifest(String source);

    /// Reads a file that holds one mapping, such as a page or the texts of a language.
    ///
    /// @throws io.taskmigo.app.domain.AppManifestException when the source is not a mapping
    Map<String, Object> mapping(String source);
}
