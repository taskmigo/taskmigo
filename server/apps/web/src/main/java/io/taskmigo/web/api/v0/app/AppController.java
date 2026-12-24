package io.taskmigo.web.api.v0.app;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.app.application.api.AppInfo;
import io.taskmigo.app.application.api.AppPageInfo;
import io.taskmigo.app.application.api.AppService;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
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
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.BasicMeta>> list(
        @RequestParam(defaultValue = "en") String locale
    ) {
        ResolvedObjectAuthorization<AppInfo> authorization = this.objectAuthorization.resolve();
        return this.responses.ok(
            this.apps.list(locale, authorization.predicate()).stream().map(Response::from).toList(),
            "resource.app.listed",
            "Apps listed"
        );
    }

    @GetMapping("/apps/pages")
    @QueryOperation("apps.pages.read")
    @Operation(summary = "Read a page of an app the caller may see", operationId = "getAppPage")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<PageResponse, ApiResponse.BasicMeta>> page(
        @Parameter(description = "Path of the page in the workspace, such as /work/tickets") @RequestParam String path,
        @RequestParam(defaultValue = "en") String locale
    ) {
        ResolvedObjectAuthorization<AppPageInfo> authorization = this.objectAuthorization.resolve();
        return this.responses.ok(
            PageResponse.from(this.apps.page(path, locale, authorization.predicate())),
            "resource.app.page.read",
            "App page read"
        );
    }

    @Schema(name = "App")
    record Response(
        @Schema(description = "Stable code, which Statements read as object.code") String code,
        @Schema(description = "Pages with this code that belong in the navigation") List<LinkResponse> links
    ) {
        static Response from(AppInfo app) {
            return new Response(
                app.code(),
                app
                    .links()
                    .stream()
                    .map(link ->
                        new LinkResponse(link.label(), link.description(), link.path(), link.group(), link.icon())
                    )
                    .toList()
            );
        }
    }

    @Schema(name = "AppLink")
    record LinkResponse(
        String label,
        @Nullable String description,
        String path,
        @Schema(description = "Part of the navigation that holds the link") String group,
        @Schema(description = "Name of an icon of the workspace") String icon
    ) {}

    @Schema(name = "AppPage")
    record PageResponse(
        String app,
        String version,
        String id,
        String title,
        @Schema(description = "Pages that lead to this one, the first one first") List<ParentResponse> parents,
        @Schema(description = "Address of each page of the app by its id") Map<String, String> pages,
        @Schema(description = "Values of the parameters in the path") Map<String, String> params,
        @Schema(description = "Operations the page may call") List<String> operations,
        @Schema(description = "Content of the page file") Map<String, Object> definition,
        @Schema(description = "Texts of the app in the requested language") Map<String, Object> messages
    ) {
        static PageResponse from(AppPageInfo page) {
            return new PageResponse(
                page.app(),
                page.version(),
                page.id(),
                page.title(),
                page
                    .parents()
                    .stream()
                    .map(parent -> new ParentResponse(parent.title(), parent.path()))
                    .toList(),
                page.pages(),
                page.params(),
                page.operations(),
                page.definition(),
                page.messages()
            );
        }
    }

    @Schema(name = "AppPageParent")
    record ParentResponse(String title, String path) {}
}
