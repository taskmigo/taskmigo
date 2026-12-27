package io.taskmigo.authorization.request;

import io.taskmigo.authorization.statement.StatementInfo;
import java.util.List;
import org.jspecify.annotations.Nullable;

/// Says whether a request may give the access that it would give, and what each Delegation Statement said about it.
public record DelegationRuling(boolean allowed, List<Verdict> verdicts) {
    public DelegationRuling {
        verdicts = List.copyOf(verdicts);
    }

    /// The answer of one Statement that covers the request.
    ///
    /// @param error why the Statement cannot be evaluated, or null when it can
    public record Verdict(StatementInfo statement, boolean matches, @Nullable String error) {}
}
