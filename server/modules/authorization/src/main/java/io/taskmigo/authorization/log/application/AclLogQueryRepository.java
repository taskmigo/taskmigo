package io.taskmigo.authorization.log.application;

import io.taskmigo.authorization.log.AclLogDetail.Input;
import io.taskmigo.authorization.log.AclLogDetail.ObjectReading;
import io.taskmigo.authorization.log.AclLogEntryInfo;
import io.taskmigo.authorization.log.AclLogStatement;
import io.taskmigo.authorization.log.AclLogStatement.Result;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.request.StatementSource.Grant;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Outcome;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Reads stored entries and the Statement versions they refer to.
public interface AclLogQueryRepository {
    OffsetPage<AclLogEntryInfo> list(
        int page,
        int perPage,
        ListQuerySpec<AclLogEntryInfo> query,
        ObjectAuthorizationPredicate<AclLogEntryInfo> authorization
    );

    /// Finds an entry whoever reads it.
    Optional<AclLogEntryInfo> find(UUID requestId);

    /// Finds an entry that the reader can see.
    Optional<StoredEntry> find(UUID requestId, ObjectAuthorizationPredicate<AclLogEntryInfo> authorization);

    /// Returns the content of Statement versions.
    Map<UUID, StatementInfo> versions(Collection<UUID> ids);

    /// Lists Statement versions by what they did in one request.
    ///
    /// @param results the versions to list
    /// @param deciding the versions that come first unless the query sorts them
    OffsetPage<UUID> versions(
        Map<UUID, Result> results,
        Set<UUID> deciding,
        int page,
        int perPage,
        ListQuerySpec<AclLogStatement> query
    );

    /// @param statements every Statement version that the actor held
    /// @param evaluations those that took part
    record StoredEntry(
        AclLogEntryInfo entry,
        List<Grant> roles,
        List<Grant> groups,
        ObjectReading object,
        Input input,
        List<StoredStatement> statements,
        List<StoredEvaluation> evaluations
    ) {}

    record StoredStatement(UUID version, List<StatementSource> sources) {}

    /// @param outcome null when the Statement filtered a collection
    record StoredEvaluation(
        UUID version,
        @Nullable Outcome outcome,
        boolean comparesAbsent,
        @Nullable String error,
        boolean decides
    ) {}
}
