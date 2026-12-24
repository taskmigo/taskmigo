package io.taskmigo.web.api.v0.app;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.app.application.api.AppInfo;
import io.taskmigo.app.application.api.AppService;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Lists the workspace apps that Object Statements let the caller see. Seeing an app grants none of its data.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "App")
class AppController {

    private final AppService apps;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    AppController(AppService apps, ObjectAuthorizationResolver objectAuthorization, ApiResponseFactory responses) {
        this.apps = apps;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @GetMapping("/apps")
    @QueryOperation("apps.list")
    @Operation(summary = "List the workspace apps the caller may see", operationId = "listApps")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.BasicMeta>> list() {
        ResolvedObjectAuthorization<AppInfo> authorization = this.objectAuthorization.resolve();
        return this.responses.ok(
            this.apps.list(authorization.predicate()).stream().map(Response::from).toList(),
            "resource.app.listed",
            "Apps listed"
        );
    }

    @Schema(name = "App")
    record Response(@Schema(description = "Stable code, which Statements read as object.code") String code) {
        static Response from(AppInfo app) {
            return new Response(app.code());
        }
    }
}
