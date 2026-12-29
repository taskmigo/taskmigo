package io.taskmigo.web.api.v0.support.pagination;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/// Binds and validates the shared query parameters for offset-paginated API endpoints.
///
/// Defaults preserve the v0 pagination contract when clients omit either parameter.
public final class OffsetPageRequest {

    // #752: the largest page whose row offset fits an int at the largest page size of 100.
    @Min(1)
    @Max(21474837)
    @Schema(
        description = "Page number to retrieve (1-based index)",
        defaultValue = "1",
        minimum = "1",
        maximum = "21474837"
    )
    private int page = 1;

    @Min(1)
    @Max(100)
    @Schema(description = "Number of items per page", defaultValue = "20", minimum = "1", maximum = "100")
    private int pageSize = 20;

    public int getPage() {
        return this.page;
    }

    public int getPageSize() {
        return this.pageSize;
    }

    public void setPage(int page) {
        this.page = page;
    }

    public void setPageSize(int pageSize) {
        this.pageSize = pageSize;
    }
}
