package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.ConditionFunctions;
import io.taskmigo.authorization.request.RequestBodyReader;
import io.taskmigo.authorization.request.UnreadableBodyException;
import io.taskmigo.authorization.request.application.model.StatementExecutionArtifact;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider.Evaluation;
import io.taskmigo.language.CompiledSource;
import io.taskmigo.language.EmbeddedLanguageException;
import io.taskmigo.language.FunctionCalls;
import java.util.HashMap;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/// Evaluates conditions with everything that one request offers them.
public final class RequestConditions {

    private static final String REQUEST = "request";

    private final Map<String, ?> principal;
    private final Map<String, ?> request;
    private final RequestBodyReader body;
    private final ConditionFunctions functions;

    public RequestConditions(
        AuthorizationPrincipal principal,
        AuthorizationRequest request,
        ConditionFunctions functions
    ) {
        this.principal = Map.of("id", principal.id().toString(), "username", principal.username());
        this.request = Map.of(
            "method",
            request.method(),
            "path",
            request.path(),
            "pathVariables",
            request.pathVariables()
        );
        this.body = request.body();
        this.functions = functions;
    }

    /// Returns the values that every condition can read, also one about an object.
    public Map<String, ?> roots() {
        return Map.of("principal", this.principal, REQUEST, this.request);
    }

    /// Evaluates a Request condition, which can also read the body and call functions.
    Evaluation evaluate(StatementExecutionArtifact statement) {
        CompiledSource policy = statement.policy();
        Map<String, @Nullable Object> withBody = new HashMap<>(this.request);
        withBody.put("body", this.lists(policy));
        Map<String, Object> roots = Map.of("principal", this.principal, REQUEST, withBody);
        return evaluate(policy, roots, this.functions.of(statement.statement().accessScope()));
    }

    /// Evaluates a condition and reports a failure instead of throwing it, so that the decision can refuse.
    public static Evaluation evaluate(CompiledSource policy, Map<String, ?> roots, FunctionCalls functions) {
        try {
            Object value = policy.evaluate(roots, functions);
            if (!(value instanceof Boolean matches)) {
                return Evaluation.ERROR;
            }
            return matches ? Evaluation.MATCHES : Evaluation.DOES_NOT_MATCH;
        } catch (AuthorizationException | EmbeddedLanguageException exception) {
            return Evaluation.ERROR;
        }
    }

    /// Reads only the lists that the condition names. They stay out when the body cannot be read, so the condition
    /// fails if it really needs one.
    private Map<String, @Nullable Object> lists(CompiledSource policy) {
        Map<String, @Nullable Object> lists = new HashMap<>();
        for (String field : BodyLists.namedBy(policy)) {
            try {
                lists.put(field, this.body.list(field));
            } catch (UnreadableBodyException _) {
                return Map.of();
            }
        }
        return lists;
    }
}
