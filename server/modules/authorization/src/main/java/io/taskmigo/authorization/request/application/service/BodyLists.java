package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.request.RequestBodyReader;
import io.taskmigo.authorization.request.UnreadableBodyException;
import io.taskmigo.authorization.request.application.model.StatementExecutionArtifact;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.language.CompiledSource;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/// Keeps the lists of a body that conditions name, because the decision is explained after the request has ended.
final class BodyLists implements RequestBodyReader {

    private static final String BODY = "body";

    private final Map<String, @Nullable List<String>> lists;

    private BodyLists(Map<String, @Nullable List<String>> lists) {
        this.lists = lists;
    }

    /// Keeps nothing, so every condition that names a list fails.
    static BodyLists none() {
        return new BodyLists(Map.of());
    }

    /// Reads every list that a Request condition names. One that cannot be read stays out.
    static BodyLists read(RequestBodyReader body, List<StatementExecutionArtifact> statements) {
        Map<String, @Nullable List<String>> lists = new HashMap<>();
        Set<String> named = statements
            .stream()
            .filter(artifact -> artifact.statement().scope() == Scope.REQUEST)
            .flatMap(artifact -> namedBy(artifact.policy()).stream())
            .collect(Collectors.toSet());
        for (String field : named) {
            try {
                lists.put(field, body.list(field));
            } catch (UnreadableBodyException _) {
                return none();
            }
        }
        return new BodyLists(lists);
    }

    /// Returns the names that a condition uses in `request.body.<name>`.
    static Set<String> namedBy(CompiledSource policy) {
        return policy
            .pathsBelow("request")
            .stream()
            .filter(path -> path.size() == 2 && path.getFirst().equals(BODY))
            .map(List::getLast)
            .collect(Collectors.toSet());
    }

    @Override
    public @Nullable List<String> list(String field) {
        if (!this.lists.containsKey(field)) {
            throw new UnreadableBodyException();
        }
        return this.lists.get(field);
    }
}
