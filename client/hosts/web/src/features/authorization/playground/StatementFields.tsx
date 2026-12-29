"use client";

import type { PlaygroundDraft, PlaygroundOperation } from "@taskmigo/protocol";
import { CodeEditor } from "@taskmigo/ui/CodeEditor";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { highlightExpression } from "#/features/shared/language/expression-highlight.ts";
import type { AttributeCatalog } from "./attributes.ts";
import { coveredOperations, requestMethods, sharedAttributes } from "./operations.ts";
import { completePolicy } from "./policy-assist.ts";

/** What a Statement says, apart from where it applies and who has it. */
export type StatementText = Pick<PlaygroundDraft, "effect" | "scope" | "method" | "path" | "policy">;

const methodItems = [{ value: "*", label: "*" }, ...requestMethods.map((value) => ({ value, label: value }))];

const effectItems = [
  { value: "allow", label: "Allow" },
  { value: "deny", label: "Deny" },
];

const scopeItems = [
  { value: "object", label: "Object" },
  { value: "request", label: "Request" },
];

export function Choose({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: string;
  items: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select items={items} value={value} onValueChange={(next) => next !== null && onChange(next)}>
      <FormSelectTrigger aria-label={label} className="w-auto min-w-28">
        <SelectValue />
      </FormSelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** The effect, the target and the condition of a Statement. */
export function StatementFields({
  draft,
  error,
  operations,
  catalog,
  onChange,
}: {
  draft: StatementText;
  /** Why the server refuses the Statement as it is now. */
  error?: string | undefined;
  /** What a Statement can target, for suggestions; empty where that is not known. */
  operations: readonly PlaygroundOperation[];
  catalog: AttributeCatalog;
  onChange: (patch: Partial<StatementText>) => void;
}) {
  const t = useTranslations("statementPlayground");
  const [caret, setCaret] = useState(draft.policy.length);
  const labelId = useId();
  const messageId = useId();
  const targetId = useId();
  const covered = coveredOperations(operations, draft);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Choose
          label="Effect"
          value={draft.effect}
          items={effectItems}
          onChange={(value) => onChange({ effect: value === "allow" ? "allow" : "deny" })}
        />
        <Choose
          label="Scope"
          value={draft.scope}
          items={scopeItems}
          onChange={(value) => onChange({ scope: value === "request" ? "request" : "object" })}
        />
        <Choose label="Method" value={draft.method} items={methodItems} onChange={(method) => onChange({ method })} />
        <FormInput
          aria-label={t("path")}
          aria-describedby={targetId}
          className="min-w-56 flex-1 font-mono text-sm"
          maxLength={2000}
          spellCheck={false}
          autoComplete="off"
          placeholder="/api/v0/tickets/.*"
          value={draft.path}
          onChange={(event) => onChange({ path: event.target.value.trim() })}
        />
      </div>
      <p id={targetId} className="text-sm break-words text-muted-foreground">
        {draft.path && operations.length > 0 && covered.length === 0 && (
          <span className="text-destructive">{t("coversNothing")}</span>
        )}
        {covered.length > 0 &&
          t("covers", {
            actions: covered
              .slice(0, 3)
              .map(({ method, path }) => `${method} ${path}`)
              .join(", "),
            more: Math.max(covered.length - 3, 0),
          })}
      </p>
      <span id={labelId} className="sr-only">
        {t("condition")}
      </span>
      <CodeEditor
        multiline
        labelledBy={labelId}
        describedBy={messageId}
        invalid={error !== undefined}
        maxLength={16_000}
        placeholder={draft.scope === "object" ? 'object.severity == "critical"' : 'return request.method == "GET";'}
        value={draft.policy}
        cursor={caret}
        highlight={highlightExpression}
        complete={async (source, cursor) =>
          completePolicy(source, cursor, draft.scope, sharedAttributes(covered), catalog)
        }
        onChange={(policy, cursor) => {
          setCaret(cursor);
          if (policy !== draft.policy) {
            onChange({ policy });
          }
        }}
      />
      <p id={messageId} role="status" className="text-sm break-words text-destructive">
        {error}
      </p>
    </div>
  );
}
