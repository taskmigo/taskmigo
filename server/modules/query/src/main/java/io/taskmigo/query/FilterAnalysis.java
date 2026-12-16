package io.taskmigo.query;

import java.util.List;
import org.jspecify.annotations.Nullable;

/// Public query assistance, deliberately independent of parser and persistence representations.
public record FilterAnalysis(
    boolean valid,
    List<Field> fields,
    List<Completion> completions,
    List<Diagnostic> diagnostics,
    @Nullable Node tree
) {
    public record Field(
        String path,
        String reference,
        String valueType,
        boolean nullable,
        boolean sortable,
        List<String> operators
    ) {}

    /// An editor replacement uses zero-based UTF-16 offsets into the exact submitted source.
    public record Completion(String label, String detail, String insertText, int start, int end) {}

    /// Editor source lines are one-based; columns are zero-based UTF-16 offsets. Schema-level errors may lack a range.
    public record Diagnostic(String category, String message, @Nullable Span span) {}

    public record Span(int startLine, int startColumn, int endLine, int endColumn) {}

    /// Read-only presentation nodes, not an executable or round-trippable expression contract.
    public record Node(String kind, String label, List<Node> children) {}
}
