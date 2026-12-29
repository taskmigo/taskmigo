"use client";

import { CodeEditor } from "@taskmigo/ui/CodeEditor";
import { useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { findNodeAtLocation } from "jsonc-parser";
import { highlightJson } from "./highlight-json.ts";
import {
  completeInput,
  type CompletionContext,
  type InputDocument,
  type InputIssue,
  type InputLookups,
} from "./input-document.ts";
import { useUserNames } from "./playground-queries.ts";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** Identifiers of Users in the resource, such as `createdBy`, which nobody can read without their names. */
function userReferences({ root }: InputDocument) {
  const object = root && findNodeAtLocation(root, ["object"]);

  return (object?.type === "object" ? (object.children ?? []) : []).flatMap(({ children }) => {
    const [key, value] = children ?? [];

    return key && value?.type === "string" && String(key.value).endsWith("By") && uuid.test(String(value.value))
      ? [{ id: String(value.value), at: value.offset + value.length }]
      : [];
  });
}

export function useIssueText() {
  const t = useTranslations("statementPlayground.issues");
  const types = useTranslations("statementPlayground.types");

  return (issue: InputIssue): string => {
    if (issue.code === "syntax") {
      return t(`syntax.${issue.problem}`);
    }
    if (issue.code === "wrongType") {
      return t(`wrongType.${issue.expected}`, { type: types(issue.expected) });
    }
    if (issue.code === "unknownOption") {
      return t(issue.code, { template: issue.template, options: issue.options });
    }
    if (issue.code === "notInTemplate") {
      return t(issue.code, { template: issue.template });
    }

    return "name" in issue ? t(issue.code, { name: issue.name }) : t(issue.code);
  };
}

/** The JSON of one input. Problems are underlined at their place and listed below with their line. */
export function InputEditor({
  name,
  document,
  issues,
  context,
  lookups,
  onChange,
}: {
  name: string;
  document: InputDocument;
  issues: readonly InputIssue[];
  context: Omit<CompletionContext, "words" | "now">;
  lookups: InputLookups;
  onChange: (source: string) => void;
}) {
  const t = useTranslations("statementPlayground");
  const issueText = useIssueText();
  const labelId = useId();
  const messageId = useId();
  const [caret, setCaret] = useState(0);
  const references = useMemo(() => userReferences(document), [document]);
  const { madeUpUser } = document;
  const stored = useUserNames(references.map(({ id }) => id).filter((id) => id !== madeUpUser?.id));

  const hints = useMemo(
    () =>
      references.flatMap(({ id, at }) => {
        const text = id === madeUpUser?.id ? madeUpUser.username : stored?.get(id);

        return text ? [{ at, text }] : [];
      }),
    [references, stored, madeUpUser],
  );

  const messages = issues
    .toSorted((one, other) => one.from - other.from)
    .map((issue) => ({
      ...issue,
      line: document.source.slice(0, issue.from).split("\n").length,
      text: issueText(issue),
    }));

  return (
    <div className="min-w-0 space-y-2">
      <span id={labelId} className="sr-only">
        {t("inputJson", { name })}
      </span>
      <CodeEditor
        multiline
        labelledBy={labelId}
        describedBy={messageId}
        invalid={issues.length > 0}
        maxLength={64_000}
        value={document.source}
        cursor={caret}
        highlight={highlightJson}
        hints={hints}
        diagnostics={messages.map(({ from, to, text }) => ({ from, to, severity: "error", message: text }))}
        complete={(source, cursor) =>
          completeInput(
            source,
            cursor,
            {
              ...context,
              now: new Date(),
              words: {
                keys: {
                  user: t("keys.user"),
                  request: t("keys.request"),
                  resource: t("keys.resource"),
                  body: t("keys.body"),
                  template: t("keys.template"),
                  object: t("keys.object"),
                  username: t("keys.username"),
                  roles: t("keys.roles"),
                  groups: t("keys.groups"),
                  id: t("keys.id"),
                },
                madeUpUser: t("suggest.madeUpUser"),
                usedByDraft: t("suggest.usedByDraft"),
                inTemplate: t("suggest.inTemplate"),
                common: t("suggest.common"),
                coveredByDraft: t("suggest.coveredByDraft"),
                otherOperations: t("suggest.otherOperations"),
                comparedByDraft: t("suggest.comparedByDraft"),
                noValue: t("suggest.noValue"),
              },
            },
            lookups,
          )
        }
        onChange={(source, cursor) => {
          setCaret(cursor);
          if (source !== document.source) {
            onChange(source);
          }
        }}
      />
      <ul id={messageId} aria-label={t("problems")} className="space-y-1 text-sm break-words text-destructive">
        {messages.map(({ from, code, line, text }) => (
          <li key={`${from}:${code}`}>{t("atLine", { line, text })}</li>
        ))}
      </ul>
    </div>
  );
}
