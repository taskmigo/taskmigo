"use client";

import { Alert, AlertDescription, AlertTitle, Badge, Button, CodeEditor, Label } from "@taskmigo/ui";
import type { LanguageNode } from "@taskmigo/protocol";
import { CircleCheck } from "lucide-react";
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
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant={node.kind === "AND" ? "default" : "secondary"}>{node.label}</Badge>
        <span className="text-xs text-muted-foreground">
          {node.kind === "AND" && "Match all conditions"}
          {node.kind === "OR" && "Match any condition"}
        </span>
      </div>
      <ul className="ml-2 space-y-1 border-l border-primary/40 pl-3">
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
  const tree = current?.tree;

  let previewStatus = "Preview unavailable. Your expression is preserved.";
  if (!source.trim()) {
    previewStatus = "No expression.";
  } else if (checking) {
    previewStatus = "Checking expression…";
  }

  return (
    <section aria-label="Logical tree" className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Query preview</h3>
        <span className="text-xs text-muted-foreground">Read-only</span>
      </div>
      {tree && source.trim() && <LogicalNode node={tree} />}
      {(!tree || !source.trim()) && <p className="text-sm text-muted-foreground">{previewStatus}</p>}
    </section>
  );
}

export function ExpressionFields({ model }: { model: ExpressionModel }) {
  const { fields } = model;

  return (
    <section aria-label="Supported fields and operators" className="space-y-2 text-xs">
      <p className="text-muted-foreground">Fields and operators supplied by the server.</p>
      {fields.length === 0 && <p className="text-muted-foreground">No field information available.</p>}
      {fields.map((field) => (
        <div key={field.path} className="space-y-1 border-b py-1.5">
          <code className="break-all font-medium text-primary">{field.reference}</code>
          <p className="text-muted-foreground">
            {field.valueType}
            {field.nullable ? " · Nullable" : ""}
            {field.sortable ? " · Sortable" : ""}
          </p>
          <p className="break-all">{field.operators.join(" · ")}</p>
        </div>
      ))}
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

  const diagnostics = useMemo(() => {
    if (!current) {
      return localDiagnostics;
    }

    const lines = source.split("\n");
    const offsets = [0];
    let offset = 0;
    for (const line of lines) {
      offset += line.length + 1;
      offsets.push(offset);
    }

    return current.diagnostics.flatMap((diagnostic) => {
      const span = diagnostic.span;
      if (!span) {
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
        return [];
      }

      const from = start + span.startColumn;
      const to = end + span.endColumn;

      return from <= to ? [{ from, to, severity: "error" as const, message: diagnostic.message }] : [];
    });
  }, [current, source, localDiagnostics]);

  let status = "Expression not validated";
  let statusColor = "text-muted-foreground";
  if (!current && localDiagnostics.length > 0) {
    status = "Invalid expression";
    statusColor = "text-destructive";
  } else if (checking) {
    status = "Checking expression…";
  } else if (current) {
    status = current.valid ? "Valid expression" : "Invalid expression";
    statusColor = current.valid ? "text-x-success" : "text-destructive";
  }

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
          <Label id={editorId}>Filter expression</Label>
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
        <p id={hintId} role="status" className={"flex items-center gap-1.5 text-xs font-medium " + statusColor}>
          {current?.valid && <CircleCheck className="size-3.5" aria-hidden="true" />}
          {status}
        </p>
      </div>
      <div className="h-8 overflow-y-auto">
        {(current?.diagnostics.length ?? localDiagnostics.length) > 0 && (
          <div aria-label="Expression diagnostics" className="space-y-1 break-all text-xs text-destructive">
            <p>{current?.diagnostics[0]?.message ?? localDiagnostics[0]?.message}</p>
            {current?.diagnostics
              .slice(1)
              .filter((diagnostic) => !diagnostic.span)
              .map((diagnostic, index) => (
                <p key={index + ":" + diagnostic.category}>{diagnostic.message}</p>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
