package io.taskmigo.web.api.v0.auth.authorization;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.Applicability;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Describes the access scopes in which a Statement counts.
///
/// @param organizationId the Organization, or that of the Project
@Schema(name = "StatementAppliesTo")
record AppliesTo(
    Kind kind,
    @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable UUID organizationId,
    @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable UUID projectId
) {
    /// @param organizationIds the Organizations of Projects
    static AppliesTo from(Applicability applicability, Map<UUID, UUID> organizationIds) {
        AccessScope only = applicability.scope();
        if (only != null) {
            return of(only, organizationIds);
        }
        AccessScope.Type every = applicability.scopeType();
        if (every == null) {
            return new AppliesTo(Kind.EVERYWHERE, null, null);
        }
        return switch (every) {
            case INSTANCE -> new AppliesTo(Kind.INSTANCE, null, null);
            case ORGANIZATION -> new AppliesTo(Kind.EVERY_ORGANIZATION, null, null);
            case PROJECT -> new AppliesTo(Kind.EVERY_PROJECT, null, null);
        };
    }

    private static AppliesTo of(AccessScope only, Map<UUID, UUID> organizationIds) {
        return switch (only.type()) {
            case INSTANCE -> new AppliesTo(Kind.INSTANCE, null, null);
            case ORGANIZATION -> new AppliesTo(Kind.ORGANIZATION, only.id(), null);
            case PROJECT -> new AppliesTo(Kind.PROJECT, organizationIds.get(only.id()), only.id());
        };
    }

    /// Tells the choices apart.
    @Schema(name = "StatementAppliesToKind")
    enum Kind {
        INSTANCE,
        ORGANIZATION,
        PROJECT,
        EVERY_ORGANIZATION,
        EVERY_PROJECT,
        EVERYWHERE,
    }
}
