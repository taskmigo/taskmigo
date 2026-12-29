package io.taskmigo.authorization.delegation;

import io.taskmigo.authorization.embeddedlanguage.AuthorizationCompilationProfile;
import io.taskmigo.authorization.embeddedlanguage.AuthorizationEmbeddedLanguageSchemas;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.language.CompiledSource;
import io.taskmigo.language.EmbeddedLanguageException;
import io.taskmigo.language.LanguageCompiler;
import java.util.Collection;
import java.util.Set;

/// Tells whether the condition of a Statement may have another answer when Roles come or go.
final class RoleCondition {

    private static final LanguageCompiler COMPILER = new LanguageCompiler();
    private static final Set<String> FUNCTIONS = Set.of(
        AuthorizationEmbeddedLanguageSchemas.ROLES_OF_USERS,
        AuthorizationEmbeddedLanguageSchemas.ROLES_OF_GROUPS,
        AuthorizationEmbeddedLanguageSchemas.ROLES_OF_ROLES
    );

    private RoleCondition() {}

    /// Returns whether the condition asks for one of the Roles. One that does more than look for a Role by its code, or
    /// that cannot be read, may mean any Role.
    static boolean dependsOn(StatementInfo statement, Collection<String> roleCodes) {
        if (statement.scope() == Scope.OBJECT || FUNCTIONS.stream().noneMatch(statement.policy()::contains)) {
            return false;
        }
        try {
            return compile(statement)
                .textsSoughtIn(FUNCTIONS)
                .map(sought -> roleCodes.stream().anyMatch(sought::contains))
                .orElse(true);
        } catch (EmbeddedLanguageException _) {
            return true;
        }
    }

    private static CompiledSource compile(StatementInfo statement) {
        return switch (statement.scope()) {
            case DELEGATION -> COMPILER.compile(
                statement.policy(),
                AuthorizationEmbeddedLanguageSchemas.delegation(),
                AuthorizationCompilationProfile.delegationPolicy()
            );
            case UI -> COMPILER.compile(
                statement.policy(),
                AuthorizationEmbeddedLanguageSchemas.ui(),
                AuthorizationCompilationProfile.uiPolicy()
            );
            case REQUEST, OBJECT -> COMPILER.compile(
                statement.policy(),
                AuthorizationEmbeddedLanguageSchemas.request(),
                AuthorizationCompilationProfile.requestPolicy()
            );
        };
    }
}
