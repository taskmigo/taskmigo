package io.taskmigo.authorization.ui.application.service;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.application.service.RequestConditions;
import io.taskmigo.authorization.request.application.service.StatementArtifactFactory;
import io.taskmigo.authorization.request.domain.RequestAuthorizationDecider.Evaluation;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.ui.UiResource;
import io.taskmigo.authorization.ui.UiResourcePattern;
import io.taskmigo.language.FunctionCalls;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/// What one UI Statement says about the parts of the user interface, for the live decisions and for the playground.
///
/// The condition is evaluated once, because it cannot depend on the part.
///
/// @param error why the condition cannot be evaluated, or null when it can
public record UiRule(Effect effect, UiResourcePattern pattern, Evaluation evaluation, @Nullable String error) {
    /// Evaluates the condition of a UI Statement for one person.
    ///
    /// @throws IllegalArgumentException when the target cannot be read, so nothing says which parts it is about
    public static UiRule of(
        StatementInfo statement,
        StatementArtifactFactory artifacts,
        AuthorizationPrincipal principal,
        FunctionCalls functions
    ) {
        UiResourcePattern pattern = UiResourcePattern.parse(statement.target().requiredUi().resource());
        Map<String, ?> roots = Map.of(
            "principal",
            Map.of("id", principal.id().toString(), "username", principal.username())
        );
        Evaluation evaluation;
        String error = null;
        try {
            evaluation = RequestConditions.evaluate(artifacts.compileUi(statement.policy()), roots, functions);
            if (evaluation == Evaluation.ERROR) {
                error = "The condition cannot be evaluated for this user";
            }
        } catch (AuthorizationException exception) {
            evaluation = Evaluation.ERROR;
            error = exception.getMessage();
        }
        return new UiRule(statement.effect(), pattern, evaluation, error);
    }

    /// Returns whether the rule is about the part. A Deny also keeps its effect on a part that was renamed; an Allow
    /// does not, so that a rename never gives more.
    public boolean targets(UiResource resource) {
        return (
            this.pattern.matches(resource.id()) ||
            (this.effect == Effect.DENY && resource.replaces().stream().anyMatch(this.pattern::matches))
        );
    }
}
