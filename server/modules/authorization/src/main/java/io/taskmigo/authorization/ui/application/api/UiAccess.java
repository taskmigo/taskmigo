package io.taskmigo.authorization.ui.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import java.util.List;

/// Decides which protected parts of the user interface a User may see.
///
/// What a User sees is no permission: every operation is authorized on its own.
public interface UiAccess {
    /// Returns the names of the parts, one for each custom Field among them, that the principal may see in the access
    /// scope.
    List<String> allowed(AuthorizationPrincipal principal, AccessScope accessScope);
}
