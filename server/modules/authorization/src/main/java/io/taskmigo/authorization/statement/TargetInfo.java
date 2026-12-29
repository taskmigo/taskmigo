package io.taskmigo.authorization.statement;

import java.util.Objects;
import org.jspecify.annotations.Nullable;

/// Describes what a Statement selects: an HTTP API, or parts of the user interface for a Statement of UI scope.
public record TargetInfo(@Nullable ApiInfo api, @Nullable UiInfo ui) {
    public TargetInfo {
        if ((api == null) == (ui == null)) {
            throw new IllegalArgumentException("a target is exactly one of api and ui");
        }
    }

    public TargetInfo(ApiInfo api) {
        this(api, null);
    }

    public static TargetInfo ofUi(String resource) {
        return new TargetInfo(null, new UiInfo(resource));
    }

    /// Returns the API selector of a Statement that is not of UI scope.
    public ApiInfo requiredApi() {
        return Objects.requireNonNull(this.api, "a UI Statement selects no API");
    }

    /// Returns the selector of a Statement of UI scope.
    public UiInfo requiredUi() {
        return Objects.requireNonNull(this.ui, "only a UI Statement selects parts of the user interface");
    }
}
