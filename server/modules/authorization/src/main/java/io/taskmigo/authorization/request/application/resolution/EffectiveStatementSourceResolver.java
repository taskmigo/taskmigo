package io.taskmigo.authorization.request.application.resolution;

import io.taskmigo.authorization.request.AssumedAccess;
import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.statement.StatementInfo;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Resolves the effective Statements of a user together with every path that leads to each of them.
public interface EffectiveStatementSourceResolver {
    /// Returns the same Statements as {@link EffectiveStatementResolver}, each once, with its sources.
    ///
    /// @param assumed what the user is assumed to have, or null for a stored user
    /// @param candidateRoleIds Roles whose paths are wanted although no Statement of them is being asked about
    Resolution resolve(UUID userId, @Nullable AssumedAccess assumed, Collection<UUID> candidateRoleIds);

    /// The effective Statements and the paths to the candidate Roles.
    record Resolution(List<SourcedStatement> statements, List<StatementSource> candidates) {
        public Resolution {
            statements = List.copyOf(statements);
            candidates = List.copyOf(candidates);
        }
    }

    /// One effective Statement with every path that grants it.
    record SourcedStatement(StatementInfo statement, List<StatementSource> sources) {
        public SourcedStatement {
            Objects.requireNonNull(statement);
            sources = List.copyOf(sources);
        }
    }
}
