package io.taskmigo.web.api.v0.auth.authorization;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Chooses the access scopes in which a new Statement counts.
///
/// @param organizationId names the Organization, also beside a Project
/// @param projectId names the Project
@Schema(name = "StatementAppliesToRequest")
record AppliesToRequest(
    @NotNull
    @Pattern(
        regexp = "instance|organization|project|every_organization|every_project|everywhere",
        message = "must be exactly instance, organization, project, every_organization, every_project or everywhere"
    )
    String kind,
    @Nullable UUID organizationId,
    @Nullable UUID projectId
) {}
