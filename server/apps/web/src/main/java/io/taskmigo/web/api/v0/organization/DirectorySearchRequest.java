package io.taskmigo.web.api.v0.organization;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

/// Binds the search text of a directory list. It is a parameter object so that a text that is too long is refused like
/// an invalid page number.
public final class DirectorySearchRequest {

    @Size(max = 255)
    @Schema(description = "Part of a name, username or key", maxLength = 255)
    private @Nullable String search;

    public @Nullable String getSearch() {
        return this.search;
    }

    public void setSearch(@Nullable String search) {
        this.search = search;
    }
}
