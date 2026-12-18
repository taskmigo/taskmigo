"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { Label } from "@taskmigo/ui/Label";
import { CodeEditor } from "@taskmigo/ui/CodeEditor";
import type { LanguageNode } from "@taskmigo/protocol";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { useId, useMemo } from "react";
import { highlightExpression } from "./expression-highlight";
import type { useExpressionAnalysis } from "./use-expression-analysis";

function LogicalNode({ node }: { node: LanguageNode }) {
  if (node.children.length === 0) {
    return (
      <div className="min-w-0 py-1">
        <code className="whitespace-pre-wrap break-all text-xs">{node.label}</code>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant={node.kind === "AND" ? "default" : "secondary"}>{node.label}</Badge>
      </div>
      <ul className="ml-2 space-y-2 border-l border-primary/40 pl-3">
        {node.children.map((child, index) => (
          <li
            key={index + ":" + child.kind}
            className="relative before:absolute before:top-3 before:-left-3 before:w-3 before:border-t before:border-primary/40"
          >
            <LogicalNode node={child} />
          </li>
        ))}
      </ul>
    </div>
  );
}

type ExpressionModel = ReturnType<typeof useExpressionAnalysis>;

export function ExpressionPreview({ model }: { model: ExpressionModel }) {
  const { source, checking, current } = model;
  const tree = current?.valid ? current.tree : undefined;

  let previewStatus = "Preview unavailable. Your expression is preserved.";
  if (!source.trim()) {
    previewStatus = "No expression.";
  } else if (current?.valid === false || model.localDiagnostics.length > 0) {
    previewStatus = "Preview unavailable for invalid expression.";
  } else if (checking) {
    previewStatus = "Checking expression…";
  }

  return (
    <section aria-label="Logical tree" className="min-w-0 space-y-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Query preview</h3>
        <span className="text-xs text-muted-foreground">Read-only</span>
      </div>
      {tree && source.trim() && <LogicalNode node={tree} />}
      {(!tree || !source.trim()) && <p className="text-sm text-muted-foreground">{previewStatus}</p>}
    </section>
  );
}

export function ExpressionEditor({
  model,
  onChange,
  placeholder,
  invalid = false,
}: {
  model: ExpressionModel;
  onChange: (source: string, cursor: number) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  const { source, caret, checking, current, complete, completionScope, localDiagnostics, error, retry } = model;
  const editorId = useId();
  const hintId = useId();

  const { diagnostics, unlocated } = useMemo(() => {
    if (!current) {
      return { diagnostics: localDiagnostics, unlocated: [] };
    }

    const unlocated: (typeof current.diagnostics)[number][] = [];

    const lines = source.split("\n");
    const offsets = [0];
    let offset = 0;
    for (const line of lines) {
      offset += line.length + 1;
      offsets.push(offset);
    }

    const diagnostics = current.diagnostics.flatMap((diagnostic) => {
      const span = diagnostic.span;
      if (!span) {
        unlocated.push(diagnostic);

        return [];
      }

      const start = offsets[span.startLine - 1];
      const end = offsets[span.endLine - 1];
      const first = lines[span.startLine - 1];
      const last = lines[span.endLine - 1];
      if (
        start === undefined ||
        end === undefined ||
        first === undefined ||
        last === undefined ||
        span.startColumn < 0 ||
        span.endColumn < 0 ||
        span.startColumn > first.length ||
        span.endColumn > last.length
      ) {
        unlocated.push(diagnostic);

        return [];
      }

      const from = start + span.startColumn;
      const to = end + span.endColumn;

      if (from > to) {
        unlocated.push(diagnostic);

        return [];
      }

      return [{ from, to, severity: "error" as const, message: diagnostic.message }];
    });

    return { diagnostics, unlocated };
  }, [current, source, localDiagnostics]);

  let status = "Expression not validated";
  let statusColor = "text-muted-foreground";
  if (!current && localDiagnostics.length > 0) {
    status = "Invalid expression";
    statusColor = "text-destructive";
  } else if (error) {
    status = "Expression validation unavailable";
    statusColor = "text-destructive";
  } else if (checking) {
    status = "Checking expression…";
  } else if (current) {
    status = current.valid ? "Valid expression" : "Invalid expression";
    statusColor = current.valid ? "text-x-success" : "text-destructive";
  }

  const messages =
    current?.diagnostics.map((diagnostic) => diagnostic.message) ??
    localDiagnostics.map((diagnostic) => diagnostic.message);

  return (
    <div className="space-y-2">
      {error && (
        <Alert variant="destructive">
          <AlertTitle>Query analysis unavailable</AlertTitle>
          <AlertDescription>
            <p>Your draft is preserved. {error.message}</p>
            <Button type="button" variant="outline" onClick={retry}>
              Retry analysis
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <div className="min-w-0 space-y-2">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Label id={editorId}>Filter expression</Label>
            <span role="status" aria-label={status} title={status} className={statusColor}>
              {current?.valid && <CircleCheck className="size-4" aria-hidden="true" />}
              {(status === "Invalid expression" || error) && <CircleAlert className="size-4" aria-hidden="true" />}
              {status === "Checking expression…" && source.trim() && (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              )}
              <span className="sr-only">{status}</span>
            </span>
          </div>
          <CodeEditor
            labelledBy={editorId}
            describedBy={hintId}
            invalid={current?.valid === false || (!current && localDiagnostics.length > 0) || invalid}
            maxLength={16_000}
            placeholder={placeholder}
            value={source}
            cursor={caret}
            highlight={highlightExpression}
            diagnostics={diagnostics}
            completionScope={completionScope}
            complete={complete}
            onChange={onChange}
          />
        </div>
        <p id={hintId} className="sr-only">
          {status} {messages.join(" ")}
        </p>
        {unlocated.length > 0 && (
          <div aria-label="Expression diagnostics" className="space-y-1 break-all text-xs text-destructive">
            {unlocated.map((diagnostic, index) => (
              <p key={index + ":" + diagnostic.category}>{diagnostic.message}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
