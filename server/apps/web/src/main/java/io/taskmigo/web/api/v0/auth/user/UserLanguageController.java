package io.taskmigo.web.api.v0.auth.user;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.identity.user.application.api.UserLanguageService;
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

/// Lets the signed-in User read and change their own interface language.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "User")
class UserLanguageController {

    private final UserLanguageService languages;
    private final ApiResponseFactory responses;

    UserLanguageController(UserLanguageService languages, ApiResponseFactory responses) {
        this.languages = languages;
        this.responses = responses;
    }

    @GetMapping("/me/language")
    @Operation(summary = "Get the signed-in user's language")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> get(JwtAuthenticationToken authentication) {
        return this.responses.ok(
            new Response(this.languages.find(userId(authentication))),
            "resource.user.language.read",
            "Language read"
        );
    }

    @PutMapping(value = "/me/language", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Set the signed-in user's language")
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> set(
        @Valid @RequestBody Request request,
        JwtAuthenticationToken authentication
    ) {
        UUID userId = userId(authentication);
        this.languages.set(userId, Objects.requireNonNull(request.language()));
        return this.responses.ok(
            new Response(this.languages.find(userId)),
            "resource.user.language.updated",
            "Language updated"
        );
    }

    private static UUID userId(JwtAuthenticationToken authentication) {
        return UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id")));
    }

    @Schema(name = "UserLanguage")
    record Response(@Schema(allowableValues = { "provider", "en", "vi", "ja" }) String language) {}

    @Schema(name = "SetUserLanguageRequest")
    record Request(
        @NotNull
        @Pattern(regexp = "provider|en|vi|ja")
        @Schema(allowableValues = { "provider", "en", "vi", "ja" })
        @Nullable
        String language
    ) {}
}
