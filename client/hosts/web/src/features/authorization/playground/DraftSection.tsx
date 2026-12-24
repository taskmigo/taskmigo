"use client";

import type { PlaygroundDraft, PlaygroundOperation } from "@taskmigo/protocol";
import { Button } from "@taskmigo/ui/Button";
import { CodeEditor } from "@taskmigo/ui/CodeEditor";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useId, useState } from "react";
import type { Choice } from "#/features/apps/components/RelationList.tsx";
import { ResourcePicker } from "#/features/apps/components/ResourcePicker.tsx";
import { highlightExpression } from "#/features/shared/language/expression-highlight.ts";
import type { AttributeCatalog } from "./attributes.ts";
import { coveredOperations, requestMethods, sharedAttributes } from "./operations.ts";
import { PlaygroundSection } from "./PlaygroundSection.tsx";
import { completePolicy } from "./policy-assist.ts";

export interface DraftModel extends Omit<PlaygroundDraft, "roleIds"> {
  roles: readonly Choice[];
}

const methodItems = [{ value: "*", label: "*" }, ...requestMethods.map((value) => ({ value, label: value }))];

const effectItems = [
  { value: "allow", label: "Allow" },
  { value: "deny", label: "Deny" },
];

const scopeItems = [
  { value: "object", label: "Object" },
  { value: "request", label: "Request" },
];

function Choose({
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

/** The Statement being written, and the Roles that would receive it. */
export const DraftSection = memo(function DraftSection({
  draft,
  error,
  operations,
  catalog,
  onChange,
}: {
  draft: DraftModel;
  /** Why the server refuses the draft as it is now. */
  error: string | undefined;
  operations: readonly PlaygroundOperation[];
  catalog: AttributeCatalog;
  onChange: (patch: Partial<DraftModel>) => void;
}) {
  const t = useTranslations("statementPlayground");
  const [picking, setPicking] = useState(false);
  const [caret, setCaret] = useState(draft.policy.length);
  const labelId = useId();
  const messageId = useId();
  const targetId = useId();
  const covered = coveredOperations(operations, draft);

  return (
    <PlaygroundSection
      title={t("draftName")}
      actions={
        <>
          <span className="text-sm">{t("assignTo")}</span>
          {draft.roles.length === 0 && <span className="text-sm text-muted-foreground">{t("everyone")}</span>}
          {draft.roles.map((role) => (
            <Button
              key={role.id}
              type="button"
              variant="outline"
              aria-label={t("removeRole", { name: role.displayName })}
              onClick={() => onChange({ roles: draft.roles.filter(({ id }) => id !== role.id) })}
            >
              {role.displayName}
              <X />
            </Button>
          ))}
          <Button type="button" variant="outline" onClick={() => setPicking(true)}>
            <Plus /> {t("addRole")}
          </Button>
        </>
      }
    >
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
      <ResourcePicker
        content={{
          operation: "roles.list",
          title: t("rolePicker.title"),
          description: t("pickRoles"),
          selectedLabel: t("rolePicker.selected"),
          searchLabel: t("rolePicker.search"),
          empty: t("rolePicker.none"),
        }}
        selected={draft.roles}
        open={picking}
        onOpenChange={setPicking}
        onDone={(roles) => {
          onChange({ roles });
          setPicking(false);
        }}
      />
    </PlaygroundSection>
  );
});
