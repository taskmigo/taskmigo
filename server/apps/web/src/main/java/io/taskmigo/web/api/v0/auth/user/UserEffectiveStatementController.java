package io.taskmigo.web.api.v0.auth.user;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.authorization.request.application.api.EffectiveStatementDisplay;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Exposes the display-only effective Statements of a User for the System Operator People Details view.
///
/// Request authorization restricts the route to System Operator through managed Statements (Administrator carries an
/// explicit Deny), and Object Authorization restricts which Users may be inspected. The response carries only each
/// Statement's code and description as one flat list; effect, scope, target, condition and grant provenance are never
/// transmitted.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "User")
class UserEffectiveStatementController {

    private final UserService users;
    private final EffectiveStatementDisplay statements;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    UserEffectiveStatementController(
        UserService users,
        EffectiveStatementDisplay statements,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.users = users;
        this.statements = statements;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @GetMapping("/users/{userId}/effective-statements")
    @QueryOperation("identity.users.effective-statements")
    @Operation(summary = "List a user's effective statements", operationId = "listEffectiveStatements")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> list(@PathVariable UUID userId) {
        ResolvedObjectAuthorization<UserInfo> authorization = this.objectAuthorization.resolve();
        this.users.requireEffectiveStatementsTarget(userId, authorization.predicate());
        return this.responses.ok(
            Response.from(this.statements.list(userId)),
            "resource.user.effective-statements.listed",
            "Effective statements listed"
        );
    }

    @Schema(name = "EffectiveStatementItem")
    record Item(String code, @Nullable String description) {}

    @Schema(name = "EffectiveStatements")
    record Response(List<Item> statements) {
        static Response from(List<EffectiveStatementDisplay.Item> statements) {
            return new Response(
                statements
                    .stream()
                    .map(item -> new Item(item.code(), item.description()))
                    .toList()
            );
        }
    }
}
