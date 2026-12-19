"use client";

import { useRef, useState } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import type { TemplateVersion } from "@taskmigo/protocol";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@taskmigo/ui/AlertDialog";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { useTicketFields } from "#/features/ticketing/ticket-fields/ticket-field-queries.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { TicketTemplateEditor } from "./TicketTemplateEditor";
import { TicketTemplateSnapshot } from "./TicketTemplateSnapshot";
import {
  draftFromSnapshot,
  fieldDifferences,
  fieldError,
  serializeField,
  templateChanges,
  templateValid,
  type TemplateDraftField,
} from "./ticket-template-management-model";

function ChangeSummary({ base, fields }: { base: TemplateVersion; fields: TemplateDraftField[] }) {
  const original = base.fields.map((field) => draftFromSnapshot(field));
  const changes = templateChanges(original, fields);

  const entries = [
    ...changes.added.map((field) => ({ field, before: undefined, after: field, kind: "Added" })),
    ...changes.changed.map((field) => ({
      field,
      before: original.find((item) => item.fieldId === field.fieldId),
      after: field,
      kind: "Modified",
    })),
    ...changes.removed.map((field) => ({ field, before: field, after: undefined, kind: "Removed" })),
  ];

  return (
    <section className="min-w-0 space-y-3">
      <h4 className="text-sm font-semibold">Changes from version {base.version}</h4>
      {entries.length === 0 && <p className="text-sm text-muted-foreground">No valid changes.</p>}
      {entries.map(({ field, before, after, kind }) => (
        <div key={field.fieldId} className="min-w-0 space-y-2 rounded-md border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={kind === "Modified" ? "outline" : "secondary"}>{kind}</Badge>
            <p className="min-w-0 break-words text-sm font-medium">{field.label || field.key}</p>
          </div>
          <p className="break-all text-xs text-muted-foreground">
            {field.key} · {field.dataType}
          </p>
          {after && fieldError(after) && (
            <p className="text-sm text-destructive">Correct the invalid draft rules before activation.</p>
          )}
          <dl className="space-y-2">
            {fieldDifferences(before, after).map((difference) => (
              <div key={difference.label} className="space-y-1 text-sm">
                <dt className="text-xs text-muted-foreground">{difference.label}</dt>
                <dd className="grid min-w-0 grid-cols-2 gap-2">
                  <span className="break-all rounded bg-muted p-2">
                    <span className="block text-xs text-muted-foreground">Before</span>
                    {difference.before}
                  </span>
                  <span className="break-all rounded border p-2">
                    <span className="block text-xs text-muted-foreground">After</span>
                    {difference.after}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </section>
  );
}

/** Activate a new version from an explicitly reviewed base; never overwrite a stale snapshot. */
export function TicketTemplateActivation({
  ticketTypeId,
  initial,
  onCancel,
  onActivated,
}: {
  ticketTypeId: string;
  initial: TemplateVersion;
  onCancel: () => void;
  onActivated: (id: string) => void;
}) {
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const registry = useTicketFields();
  const lock = useRef(false);
  const [base, setBase] = useState(initial);
  const [fields, setFields] = useState(() => initial.fields.map((field) => draftFromSnapshot(field)));
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [needsReview, setNeedsReview] = useState(initial.status !== "ACTIVE");
  const [latest, setLatest] = useState<TemplateVersion>();

  const valid = registry.isSuccess && templateValid(fields, registry.data.data);

  const changes = templateChanges(
    base.fields.map((field) => draftFromSnapshot(field)),
    fields,
  );

  const changed = changes.added.length + changes.removed.length + changes.changed.length > 0;
  const canActivate = valid && changed && !needsReview && !pending;

  async function refresh() {
    if (lock.current) {
      return;
    }
    lock.current = true;
    setPending(true);
    setFailure(undefined);
    setLatest(undefined);
    try {
      const type = unwrapSdkResult(await sdk.ticketTypes.get({ id: ticketTypeId })).data;

      const snapshot = unwrapSdkResult(
        await sdk.ticketTypes.getTemplate({ id: ticketTypeId, templateVersionId: type.currentTemplate.id }),
      ).data;

      if (type.id !== ticketTypeId || snapshot.id !== type.currentTemplate.id || snapshot.status !== "ACTIVE") {
        throw new Error("The active Template changed during refresh.");
      }
      setLatest(snapshot);
      await registry.refetch();
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure("Unable to confirm the current version. Refresh again before activating.");
      }
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  async function activate() {
    if (!canActivate || !confirming || lock.current) {
      return;
    }
    lock.current = true;
    setPending(true);
    setConfirming(false);
    setFailure(undefined);
    try {
      const result = unwrapSdkResult(
        await sdk.ticketTypes.createTemplate({
          id: ticketTypeId,
          expectedTemplateVersionId: base.id,
          fields: fields.map((field) => serializeField(field)),
        }),
      ).data;

      if (result.id === base.id || result.status !== "ACTIVE" || result.version !== base.version + 1) {
        throw new Error("Unexpected activated Template.");
      }
      onActivated(result.id);
    } catch (error) {
      if (!recoverSession(error)) {
        if (error instanceof SdkRequestError && error.status === 403) {
          setFailure("You do not have permission to activate a Template.");
        } else if (error instanceof SdkRequestError && (error.status === 400 || error.status === 422)) {
          setFailure("The server rejected these field rules. Review the values and try again.");
        } else {
          setNeedsReview(true);

          setFailure(
            error instanceof SdkRequestError && error.status === 409
              ? "Activation conflicts with the current Template or Field registry. Your draft is preserved."
              : "The activation could not be confirmed. Refresh persisted state before trying again.",
          );
        }
      }
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="template-activation-heading" className="space-y-4 rounded-lg border p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h3 id="template-activation-heading" className="font-semibold">
            Create new version
          </h3>
          <p className="text-sm text-muted-foreground">
            Based on version {base.version} · Existing Tickets retain their original Template.
          </p>
        </div>
        <Badge variant="secondary">Unsaved</Badge>
      </header>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>Unable to activate template</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      {needsReview && (
        <div className="space-y-3 rounded-lg border p-3">
          <p role="alert">Review the latest active version before activating this draft.</p>
          <Button variant="outline" disabled={pending} onClick={() => void refresh()}>
            {pending ? "Refreshing…" : "Refresh current version"}
          </Button>
          {latest && <TicketTemplateSnapshot template={latest} />}
          {latest && (
            <>
              <ChangeSummary base={latest} fields={fields} />
              <p className="text-sm text-muted-foreground">
                Reconcile your draft below. Using this base will retain your draft; it will not merge fields
                automatically.
              </p>
              <Button
                disabled={pending}
                onClick={() => {
                  setBase(latest);
                  setLatest(undefined);
                  setNeedsReview(false);
                  setFailure(undefined);
                }}
              >
                Use reviewed version as base
              </Button>
            </>
          )}
        </div>
      )}
      <TicketTemplateEditor fields={fields} registry={registry} disabled={pending || confirming} onChange={setFields} />
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <div className="min-w-0 text-sm text-muted-foreground">
          {changes.added.length} added · {changes.changed.length} modified · {changes.removed.length} removed
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
          <Button disabled={!canActivate} onClick={() => setConfirming(true)}>
            {pending ? "Working…" : "Review changes"}
          </Button>
        </div>
      </footer>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Review template changes</AlertDialogTitle>
            <AlertDialogDescription>
              Version {base.version} → Version {base.version + 1}. Previous versions and existing Tickets remain
              unchanged.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ChangeSummary base={base} fields={fields} />
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <Button disabled={!canActivate} onClick={() => void activate()}>
              Activate version {base.version + 1}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
