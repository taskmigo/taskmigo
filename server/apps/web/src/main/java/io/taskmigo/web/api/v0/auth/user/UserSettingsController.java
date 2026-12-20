package io.taskmigo.web.api.v0.auth.user;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.identity.user.application.api.UserDisplay;
import io.taskmigo.identity.user.application.api.UserDisplayService;
import io.taskmigo.identity.user.application.api.UserLanguageService;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Lets the signed-in User read and change their own account settings: interface language and theme color.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "User")
class UserSettingsController {

    private final UserLanguageService languages;
    private final UserDisplayService displays;
    private final ApiResponseFactory responses;

    UserSettingsController(UserLanguageService languages, UserDisplayService displays, ApiResponseFactory responses) {
        this.languages = languages;
        this.displays = displays;
        this.responses = responses;
    }

    @GetMapping("/me/settings")
    @Operation(summary = "Get the signed-in user's settings")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> get(JwtAuthenticationToken authentication) {
        return this.responses.ok(
            this.current(userId(authentication)),
            "resource.user.settings.read",
            "Settings read"
        );
    }

    @PatchMapping(value = "/me/settings", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Change the signed-in user's settings; omitted settings stay as they are")
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> change(
        @Valid @RequestBody Request request,
        JwtAuthenticationToken authentication
    ) {
        UUID userId = userId(authentication);
        String language = request.language();
        String themeColor = request.themeColor();
        if (language != null) {
            this.languages.set(userId, language);
        }
        if (themeColor != null) {
            this.displays.set(userId, new UserDisplay(themeColor));
        }
        return this.responses.ok(this.current(userId), "resource.user.settings.updated", "Settings updated");
    }

    private Response current(UUID userId) {
        return new Response(this.languages.find(userId), this.displays.find(userId).themeColor());
    }

    private static UUID userId(JwtAuthenticationToken authentication) {
        return UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id")));
    }

    @Schema(name = "UserSettings")
    record Response(
        @Schema(allowableValues = { "provider", "en", "vi", "ja" }) String language,
        @Schema(allowableValues = { "indigo", "blue" }) String themeColor
    ) {}

    @Schema(name = "ChangeUserSettingsRequest")
    record Request(
        @Pattern(regexp = "provider|en|vi|ja")
        @Schema(allowableValues = { "provider", "en", "vi", "ja" })
        @Nullable
        String language,
        @Pattern(regexp = "indigo|blue")
        @Schema(allowableValues = { "indigo", "blue" })
        @Nullable
        String themeColor
    ) {}
}
