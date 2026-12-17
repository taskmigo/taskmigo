package io.taskmigo.query;

import java.util.List;
import org.jspecify.annotations.Nullable;

/// Authoritative query verdict and read-only presentation for the effective schema.
public record FilterAnalysis(String schemaRevision, boolean valid, List<Diagnostic> diagnostics, @Nullable Node tree) {
    /// Editor source lines are one-based; columns are zero-based UTF-16 offsets. Schema-level errors may lack a range.
    public record Diagnostic(String category, String message, @Nullable Span span) {}

    public record Span(int startLine, int startColumn, int endLine, int endColumn) {}

    /// Read-only presentation nodes, not an executable or round-trippable expression contract.
    public record Node(String kind, String label, List<Node> children) {}
}
