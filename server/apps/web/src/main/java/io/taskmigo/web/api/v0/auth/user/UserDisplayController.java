package io.taskmigo.web.api.v0.auth.user;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.identity.user.application.api.UserDisplay;
import io.taskmigo.identity.user.application.api.UserDisplayService;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Lets the signed-in User read and change their own display preferences.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "User")
class UserDisplayController {

    private final UserDisplayService displays;
    private final ApiResponseFactory responses;

    UserDisplayController(UserDisplayService displays, ApiResponseFactory responses) {
        this.displays = displays;
        this.responses = responses;
    }

    @GetMapping("/me/display")
    @Operation(summary = "Get the signed-in user's display preferences")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> get(JwtAuthenticationToken authentication) {
        return this.responses.ok(
            Response.of(this.displays.find(userId(authentication))),
            "resource.user.display.read",
            "Display preferences read"
        );
    }

    @PutMapping(value = "/me/display", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Set the signed-in user's display preferences")
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> set(
        @Valid @RequestBody Request request,
        JwtAuthenticationToken authentication
    ) {
        UUID userId = userId(authentication);
        this.displays.set(
            userId,
            new UserDisplay(Objects.requireNonNull(request.themeColor()), Objects.requireNonNull(request.pageWidth()))
        );
        return this.responses.ok(
            Response.of(this.displays.find(userId)),
            "resource.user.display.updated",
            "Display preferences updated"
        );
    }

    private static UUID userId(JwtAuthenticationToken authentication) {
        return UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id")));
    }

    @Schema(name = "UserDisplay")
    record Response(
        @Schema(allowableValues = { "indigo", "blue" }) String themeColor,
        @Schema(allowableValues = { "container", "fluid" }) String pageWidth
    ) {
        static Response of(UserDisplay display) {
            return new Response(display.themeColor(), display.pageWidth());
        }
    }

    @Schema(name = "SetUserDisplayRequest")
    record Request(
        @NotNull
        @Pattern(regexp = "indigo|blue")
        @Schema(allowableValues = { "indigo", "blue" })
        @Nullable
        String themeColor,
        @NotNull
        @Pattern(regexp = "container|fluid")
        @Schema(allowableValues = { "container", "fluid" })
        @Nullable
        String pageWidth
    ) {}
}
