package io.taskmigo.app.application.api;

import java.util.List;

/// Installs the apps that come with the product.
public interface AppProvisioningService {
    /// Checks the manifests without changing anything.
    ///
    /// @param manifests the YAML manifest of every built-in app
    /// @throws io.taskmigo.app.domain.AppManifestException when a manifest breaks a rule or two manifests clash
    void validate(List<String> manifests);

    /// Makes the installed built-in apps equal to the manifests: installs, replaces and removes as needed.
    ///
    /// @param manifests the YAML manifest of every built-in app
    /// @throws io.taskmigo.app.domain.AppManifestException when a manifest breaks a rule or two manifests clash
    void reconcile(List<String> manifests);
}
