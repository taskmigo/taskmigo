"use client";

import type { AclLogDetail } from "@taskmigo/protocol";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@taskmigo/ui/Table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { highlightJson } from "../playground/highlight-json.ts";
import { conditionInput, cookiePairs, placed } from "./acl-log-input.ts";

const colors = new Map([
  ["property", "text-primary"],
  ["string", "text-x-success"],
]);

function Json({ value }: { value: unknown }) {
  const tokens = placed(highlightJson(JSON.stringify(value, undefined, 2)), (token) => token.value);

  return (
    <pre className="max-h-96 overflow-auto rounded-md border bg-background px-3 py-2.5 font-mono text-sm leading-6 break-words whitespace-pre-wrap">
      {tokens.map(({ value: text, className, start }) => (
        <span key={start} className={className && colors.get(className)}>
          {text}
        </span>
      ))}
    </pre>
  );
}

function Pairs({ pairs }: { pairs: readonly { name: string; value: string }[] }) {
  return (
    <div className="overflow-hidden rounded-md border bg-background">
      <Table>
        <TableBody>
          {placed(pairs, (pair) => pair.name).map(({ name, value, start }) => (
            <TableRow key={start}>
              <TableHead
                scope="row"
                className="h-auto w-px py-2 pl-3 align-top font-mono text-sm leading-6 font-normal whitespace-nowrap max-sm:whitespace-normal"
              >
                {name}
              </TableHead>
              <TableCell className="py-2 font-mono leading-6 break-all whitespace-normal">{value}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** The masked request as the actor sent it, and what the conditions of Statements read from it. */
export function AclLogInput({ detail }: { detail: AclLogDetail }) {
  const t = useTranslations("aclLog");
  const { input, entry } = detail;
  const none = <p className="text-sm text-muted-foreground">{t("none")}</p>;
  const pairs = (list: readonly { name: string; value: string }[]) => (list.length > 0 ? <Pairs pairs={list} /> : none);

  const tabs: [string, string, ReactNode][] = [
    ["read", t("readByStatements"), <Json key="read" value={conditionInput(detail)} />],
    ["requestHeaders", "Request Header", pairs(input.requestHeaders)],
    ["cookies", "Cookie", pairs(cookiePairs(input.cookies ?? ""))],
    ["body", "Request Body", (input.body ?? undefined) === undefined ? none : <Json key="body" value={input.body} />],
    ["responseHeaders", "Response Header", pairs(input.responseHeaders)],
  ];

  return (
    <div className="space-y-4">
      <dl>
        <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">URL</dt>
        <dd className="mt-1.5 font-mono text-sm break-all">
          {entry.method} {input.url}
        </dd>
      </dl>
      <Tabs defaultValue="read">
        <TabsList appearance="segmented" className="w-fit max-w-full overflow-x-auto">
          {tabs.map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="shrink-0">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(([value, , content]) => (
          <TabsContent key={value} value={value} className="pt-3">
            {content}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
