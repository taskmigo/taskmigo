package io.taskmigo.web.api.v0.auth.user;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.identity.user.application.api.TimeZoneRules;
import io.taskmigo.identity.user.application.api.UserDisplay;
import io.taskmigo.identity.user.application.api.UserDisplayService;
import io.taskmigo.identity.user.application.api.UserLanguageService;
import io.taskmigo.identity.user.application.api.UserOrdering;
import io.taskmigo.identity.user.application.api.UserOrderingService;
import io.taskmigo.identity.user.application.api.UserTimeZone;
import io.taskmigo.identity.user.application.api.UserTimeZoneService;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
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

/// Lets the signed-in User read and change their own account settings: interface language, theme color, time zone
/// and default orders.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "User")
class UserSettingsController {

    private final UserLanguageService languages;
    private final UserDisplayService displays;
    private final UserTimeZoneService timeZones;
    private final ApiResponseFactory responses;
    private final UserOrderingService orderings;

    UserSettingsController(
        UserLanguageService languages,
        UserDisplayService displays,
        UserTimeZoneService timeZones,
        ApiResponseFactory responses,
        UserOrderingService orderings
    ) {
        this.orderings = orderings;
        this.languages = languages;
        this.displays = displays;
        this.timeZones = timeZones;
        this.responses = responses;
    }

    @GetMapping("/me/settings")
    @Operation(summary = "Get the signed-in user's settings")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> get(JwtAuthenticationToken authentication) {
        return this.responses.ok(this.current(userId(authentication)), "resource.user.settings.read", "Settings read");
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
        String timeZone = request.timeZone();
        // First, because it is the only value that can still be rejected here.
        if (timeZone != null) {
            this.timeZones.set(userId, timeZone);
        }
        if (language != null) {
            this.languages.set(userId, language);
        }
        if (themeColor != null) {
            this.displays.set(userId, new UserDisplay(themeColor));
        }
        this.orderings.change(userId, request.commentOrder(), request.discussionOrder());
        return this.responses.ok(this.current(userId), "resource.user.settings.updated", "Settings updated");
    }

    @GetMapping("/me/settings/time-zones")
    @Operation(
        summary = "List the time zones the signed-in user can choose, with their offsets at this moment",
        operationId = "listTimeZones"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<TimeZoneOption>, ApiResponse.BasicMeta>> timeZones() {
        Instant now = Instant.now();
        return this.responses.ok(
            this.timeZones
                .supported()
                .stream()
                .map(zone -> new TimeZoneOption(zone.name(), zone.formerNames(), zone.offsetAt(now)))
                .toList(),
            "resource.user.settings.time-zones.listed",
            "Time zones listed"
        );
    }

    private Response current(UUID userId) {
        UserTimeZone timeZone = this.timeZones.find(userId);
        UserOrdering ordering = this.orderings.find(userId);
        return new Response(
            this.languages.find(userId),
            this.displays.find(userId).themeColor(),
            timeZone.chosen(),
            Rules.from(timeZone.rules()),
            ordering.comments(),
            ordering.discussions()
        );
    }

    private static UUID userId(JwtAuthenticationToken authentication) {
        return UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id")));
    }

    @Schema(name = "UserSettings")
    record Response(
        @Schema(allowableValues = { "provider", "en", "vi", "ja" }) String language,
        @Schema(allowableValues = { "indigo", "blue" }) String themeColor,
        @Schema(description = "The time zone the user chose; null until they choose one") @Nullable String timeZone,
        @Schema(description = "The rules that apply: UTC when no supported time zone is chosen") Rules timeZoneRules,
        @Schema(allowableValues = { "asc", "desc" }, description = "Default order of comments") String commentOrder,
        @Schema(allowableValues = { "asc", "desc" }, description = "Default order of discussions")
        String discussionOrder
    ) {}

    @Schema(name = "TimeZoneRules")
    record Rules(
        String name,
        @Schema(description = "UTC offset in seconds before the first change") int initialOffset,
        @Schema(description = "Every change of the UTC offset, oldest first") List<OffsetChange> changes
    ) {
        static Rules from(TimeZoneRules rules) {
            return new Rules(
                rules.name(),
                rules.initialOffset(),
                rules
                    .changes()
                    .stream()
                    .map(change -> new OffsetChange(change.at(), change.offset()))
                    .toList()
            );
        }
    }

    @Schema(name = "TimeZoneOffsetChange")
    record OffsetChange(
        @Schema(description = "Epoch second from which the offset applies") long at,
        @Schema(description = "UTC offset in seconds") int offset
    ) {}

    @Schema(name = "TimeZoneOption")
    record TimeZoneOption(
        String name,
        @Schema(description = "Older names of the same place") List<String> formerNames,
        @Schema(description = "UTC offset in seconds at this moment") int offset
    ) {}

    @Schema(name = "ChangeUserSettingsRequest")
    record Request(
        @Pattern(regexp = "provider|en|vi|ja")
        @Schema(allowableValues = { "provider", "en", "vi", "ja" })
        @Nullable
        String language,
        @Pattern(regexp = "indigo|blue") @Schema(allowableValues = { "indigo", "blue" }) @Nullable String themeColor,
        @Size(max = 64) @Nullable String timeZone,
        @Pattern(regexp = "asc|desc") @Schema(allowableValues = { "asc", "desc" }) @Nullable String commentOrder,
        @Pattern(regexp = "asc|desc") @Schema(allowableValues = { "asc", "desc" }) @Nullable String discussionOrder
    ) {}
}
