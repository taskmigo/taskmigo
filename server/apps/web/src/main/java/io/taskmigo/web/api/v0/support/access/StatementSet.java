package io.taskmigo.web.api.v0.support.access;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import io.taskmigo.authorization.statement.StatementInfo;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Lists the Statements of a Role, separating its own from those of its child Roles.
@Schema(name = "StatementSet", description = "Direct Statements, kept apart from what is only inherited.")
public record StatementSet(List<Reference> assigned, List<Inherited> inherited) {
    /// One Statement that the Role is assigned directly.
    @Schema(name = "StatementReference", description = "A Statement the Role is assigned directly.")
    public record Reference(
        UUID id,
        String code,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String description,
        @Schema(allowableValues = { "ALLOW", "DENY" }) String effect
    ) {
        static Reference from(StatementInfo statement) {
            return new Reference(statement.id(), statement.code(), statement.description(), statement.effect().name());
        }
    }

    /// One inherited Statement with every child Role that leads to it.
    @Schema(name = "StatementInherited", description = "A Statement the Role only has through a child Role.")
    public record Inherited(
        UUID id,
        String code,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String description,
        @Schema(allowableValues = { "ALLOW", "DENY" }) String effect,
        List<AccessSet.Via> via
    ) {
        static Inherited from(StatementInfo statement, List<AccessSet.Via> via) {
            return new Inherited(
                statement.id(),
                statement.code(),
                statement.description(),
                statement.effect().name(),
                via
            );
        }
    }
}
