"use client";

import { useQuery } from "@tanstack/react-query";
import type { AclLogDetail as Detail } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { DecisionBadge } from "../playground/OutcomeBadge.tsx";
import { PlaygroundSection } from "../playground/PlaygroundSection.tsx";
import { AclLogInput } from "./AclLogInput.tsx";
import { Api, Moment, useActorName } from "./AclLogParts.tsx";
import { AclLogStatements } from "./AclLogStatements.tsx";

/** Browsers offer the clipboard only on a secure origin; elsewhere people select the text. */
function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  if (!globalThis.isSecureContext) {
    return;
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      iconOnly
      aria-label={label}
      onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}
      onBlur={() => setCopied(false)}
    >
      {copied ? <Check /> : <Copy />}
    </Button>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-1.5 text-base font-medium break-words text-foreground">{children}</dd>
    </div>
  );
}

const names = (grants: Detail["roles"]) => grants.map(({ name }) => name).join(", ") || "—";

function ActorSection({ detail }: { detail: Detail }) {
  const t = useTranslations("aclLog");
  const actorName = useActorName();

  return (
    <PlaygroundSection title={t("actor")}>
      <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="User">{actorName(detail.entry)}</Field>
        <Field label="Username">{detail.entry.actorUsername ?? "—"}</Field>
        <Field label="Role">{names(detail.roles)}</Field>
        <Field label="Group">{names(detail.groups)}</Field>
      </dl>
    </PlaygroundSection>
  );
}

function Content({ detail }: { detail: Detail }) {
  const t = useTranslations("aclLog");
  const { entry } = detail;

  return (
    <article aria-label={entry.id} className="min-w-0 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-xl font-semibold break-all">{entry.id}</h1>
            <CopyButton text={entry.id} label={t("copyId")} />
          </div>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <Api entry={entry} />
            <Moment at={entry.occurredAt} />
            <span>HTTP {entry.status}</span>
          </p>
        </div>
        <DecisionBadge allowed={entry.allowed} />
      </header>
      <ActorSection detail={detail} />
      <PlaygroundSection title="Input">
        <AclLogInput detail={detail} />
      </PlaygroundSection>
      <PlaygroundSection title="Statement">
        <AclLogStatements detail={detail} />
      </PlaygroundSection>
    </article>
  );
}

/** One recorded request: who sent it, with what input, and the Statements that allowed or refused it. */
export function AclLogDetail({ id }: { id: string }) {
  const t = useTranslations("aclLog");
  const ui = useTranslations("people.detail");
  const sdk = useSDK();
  const errorText = useErrorText();

  const resource = useQuery({
    queryKey: ["aclLogs", id],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.aclLogs.get({ id }, { signal })),
  });

  if (resource.isPending) {
    return (
      <div role="status" aria-label={t("loading")} className="space-y-4">
        <Skeleton aria-hidden="true" className="h-10 w-96 max-w-full" />
        <Skeleton aria-hidden="true" className="h-24 w-full" />
      </div>
    );
  }
  if (resource.error instanceof SdkRequestError && resource.error.status === 404) {
    return (
      <Alert>
        <AlertTitle>{t("notFound")}</AlertTitle>
        <AlertDescription>{t("notFoundHint")}</AlertDescription>
      </Alert>
    );
  }
  if (resource.isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{errorText(resource.error)}</AlertTitle>
        <AlertDescription>
          <Button variant="outline" onClick={() => void resource.refetch()}>
            {ui("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return <Content detail={resource.data.data} />;
}
