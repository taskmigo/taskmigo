package io.taskmigo.app.application.api;

import java.util.List;

/// Installs the apps that come with the product.
public interface AppProvisioningService {
    /// Checks the packages without changing anything.
    ///
    /// @param packages the package of every built-in app
    /// @throws io.taskmigo.app.domain.AppManifestException when a package breaks a rule or two packages clash
    void validate(List<AppPackage> packages);

    /// Makes the installed built-in apps equal to the packages: installs, replaces and removes as needed.
    ///
    /// @param packages the package of every built-in app
    /// @throws io.taskmigo.app.domain.AppManifestException when a package breaks a rule or two packages clash
    void reconcile(List<AppPackage> packages);
}
