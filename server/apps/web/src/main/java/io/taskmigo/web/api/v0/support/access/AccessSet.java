package io.taskmigo.web.api.v0.support.access;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import java.util.UUID;

/// Lists Groups or Roles, separating direct assignments from inherited ones.
@Schema(name = "AccessSet", description = "Direct assignments, kept apart from what is only inherited.")
public record AccessSet(List<Reference> assigned, List<Inherited> inherited) {
    /// One directly assigned entry.
    @Schema(name = "AccessReference", description = "A Group or Role that is assigned directly.")
    public record Reference(
        UUID id,
        String code,
        String displayName,
        @Schema(description = "Whether the assignment can never be removed.") boolean mandatory
    ) {}

    /// One source of an inherited entry.
    @Schema(name = "AccessVia", description = "A directly assigned Group or Role that leads to this inherited entry.")
    public record Via(@Schema(allowableValues = { "GROUP", "ROLE" }) String kind, UUID id, String displayName) {}

    /// One inherited entry with every source that leads to it.
    @Schema(name = "AccessInherited", description = "A Group or Role that is only held through another assignment.")
    public record Inherited(UUID id, String code, String displayName, List<Via> via) {}
}
