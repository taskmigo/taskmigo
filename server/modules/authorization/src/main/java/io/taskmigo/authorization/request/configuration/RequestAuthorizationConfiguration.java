package io.taskmigo.authorization.request.configuration;

import io.micrometer.observation.ObservationRegistry;
import io.taskmigo.authorization.object.AccessScopeFields;
import io.taskmigo.authorization.object.application.api.ObjectAuthorization;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation;
import io.taskmigo.authorization.object.application.resolution.ObjectAuthorizationTargetResolver;
import io.taskmigo.authorization.request.RequestBodyListResolver;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.authorization.request.application.api.EffectiveStatementDisplay;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.authorization.request.application.api.StatementPlayground;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver;
import io.taskmigo.authorization.request.application.resolution.HeldStatementResolver;
import io.taskmigo.authorization.request.application.service.AccessibleScopesService;
import io.taskmigo.authorization.request.application.service.EffectiveStatementDisplayService;
import io.taskmigo.authorization.request.application.service.RequestAuthorizationService;
import io.taskmigo.authorization.request.application.service.RuntimeStatementPolicyValidator;
import io.taskmigo.authorization.request.application.service.StatementArtifactFactory;
import io.taskmigo.authorization.request.application.service.StatementPlaygroundService;
import io.taskmigo.authorization.statement.application.StatementPolicyValidator;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.authorization.ui.application.api.UiAccess;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import io.taskmigo.authorization.ui.application.service.UiAccessService;
import io.taskmigo.language.LanguageCompiler;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class RequestAuthorizationConfiguration {

    @Bean
    StatementArtifactFactory statementArtifactFactory(
        LanguageCompiler compiler,
        ObjectAuthorizationTargetResolver targetResolver,
        ObjectProvider<RequestBodyListResolver> bodyLists,
        ObjectProvider<AccessScopeFields> fields
    ) {
        // An application without an API, such as the migration, evaluates no requests.
        return new StatementArtifactFactory(
            compiler,
            targetResolver,
            bodyLists.getIfAvailable(() -> RequestBodyListResolver.NONE),
            fields.getIfAvailable(() -> AccessScopeFields.NONE)
        );
    }

    @Bean
    StatementPolicyValidator statementPolicyValidator(
        StatementArtifactFactory artifacts,
        ObjectAuthorization objects,
        ObjectAuthorizationTargetResolver targetResolver,
        ObjectProvider<UiResourceCatalog> uiResources
    ) {
        return new RuntimeStatementPolicyValidator(
            artifacts,
            objects,
            targetResolver,
            uiResources.getIfAvailable(() -> UiResourceCatalog.NONE)
        );
    }

    @Bean
    RequestAuthorization requestAuthorization(
        EffectiveStatementResolver statements,
        StatementArtifactFactory artifacts,
        EffectiveRoleResolver roles,
        ObjectProvider<ObservationRegistry> observations
    ) {
        return new RequestAuthorizationService(
            statements,
            artifacts,
            roles,
            observations.getIfAvailable(() -> ObservationRegistry.NOOP)
        );
    }

    @Bean
    UiAccess uiAccess(
        EffectiveStatementResolver statements,
        StatementArtifactFactory artifacts,
        EffectiveRoleResolver roles,
        ObjectProvider<UiResourceCatalog> uiResources
    ) {
        return new UiAccessService(
            statements,
            artifacts,
            roles,
            uiResources.getIfAvailable(() -> UiResourceCatalog.NONE)
        );
    }

    @Bean
    AccessibleScopes accessibleScopes(
        HeldStatementResolver statements,
        StatementArtifactFactory artifacts,
        EffectiveRoleResolver roles
    ) {
        return new AccessibleScopesService(statements, artifacts, roles);
    }

    @Bean
    EffectiveStatementDisplay effectiveStatementDisplay(EffectiveStatementResolver statements) {
        return new EffectiveStatementDisplayService(statements);
    }

    @Bean
    StatementPlayground statementPlayground(
        EffectiveStatementSourceResolver effective,
        StatementArtifactFactory artifacts,
        ObjectAuthorizationSimulation objects,
        StatementService statements,
        EffectiveRoleResolver roles
    ) {
        return new StatementPlaygroundService(effective, artifacts, objects, statements, roles);
    }
}
