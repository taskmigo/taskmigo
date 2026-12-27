package io.taskmigo.web.api.v0.auth.authorization;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import io.taskmigo.authorization.core.AccessScope;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Names an access scope.
///
/// @param id the Organization or Project, or null for the Instance
@Schema(name = "AccessScopeReference")
record AccessScopeReference(AccessScope.Type type, @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable UUID id) {
    static AccessScopeReference from(AccessScope accessScope) {
        return new AccessScopeReference(accessScope.type(), accessScope.isInstance() ? null : accessScope.id());
    }
}
