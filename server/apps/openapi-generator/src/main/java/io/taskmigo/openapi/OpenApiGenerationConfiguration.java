package io.taskmigo.openapi;

import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.info.Info;
import io.taskmigo.query.QuerySchemaView;
import java.util.List;
import org.springdoc.core.models.GroupedOpenApi;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class OpenApiGenerationConfiguration {

    @Bean
    GroupedOpenApi v0OpenApi(List<QuerySchemaView> schemas) {
        return GroupedOpenApi.builder()
            .group("v0")
            .pathsToMatch("/api/v{version}/**")
            .addOperationCustomizer(new FilterByOpenApiCustomizer(schemas))
            .addOperationCustomizer(new AccessScopeOpenApiCustomizer())
            .addOperationCustomizer((operation, _) -> withOptionalOrganization(operation))
            .addOpenApiCustomizer(openApi ->
                openApi.info(new Info().title("Taskmigo API").version("v0").description("Taskmigo API"))
            )
            .build();
    }

    /// A handler always receives an Organization, so Springdoc takes the selection for a required one.
    private static Operation withOptionalOrganization(Operation operation) {
        if (operation.getParameters() != null) {
            operation
                .getParameters()
                .stream()
                .filter(parameter -> "organizationId".equals(parameter.getName()) && "query".equals(parameter.getIn()))
                .forEach(parameter -> parameter.setRequired(false));
        }
        return operation;
    }
}
