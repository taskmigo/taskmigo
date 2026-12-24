"use client";

import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import type { CallAction, DataSource } from "../../definition.ts";
import { submittedInput } from "../../form-values.ts";
import { callOperation } from "../../operations.ts";
import { panelActions } from "../panel.ts";
import { ResponsiveDialog } from "../ResponsiveDialog.tsx";
import { SchemaChanges } from "./SchemaChanges.tsx";
import {
  draftFromSnapshot,
  schemaChanges,
  schemaValid,
  schemaVersion,
  serializeField,
  type DraftField,
  type SchemaVersion,
} from "./schema-draft.ts";
import { SchemaEditor } from "./SchemaEditor.tsx";
import { SchemaSnapshot } from "./SchemaSnapshot.tsx";
import { useRegistry } from "./use-registry.ts";

const snapshotDraft = (version: SchemaVersion) => version.fields.map((field) => draftFromSnapshot(field));

/** Refusals that keep the reviewed base: the server looked at the draft and changed nothing. */
const refused = new Set([400, 403, 422]);

/** Activates a new version from an explicitly reviewed base; it never overwrites a stale snapshot. */
export function NewVersion({
  initial,
  source,
  activate,
  title,
  failed,
  readActive,
  onCancel,
  onActivated,
}: {
  initial: SchemaVersion;
  source: DataSource;
  activate: CallAction;
  title: string;
  failed: string;
  /** Reads the version that is in use now. */
  readActive: () => Promise<SchemaVersion>;
  onCancel: () => void;
  onActivated: (id: string) => void;
}) {
  const t = useTranslations("components.schema.activation");
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const registry = useRegistry(source);
  const lock = useRef(false);
  const [base, setBase] = useState(initial);
  const [fields, setFields] = useState<readonly DraftField[]>(() => snapshotDraft(initial));
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [needsReview, setNeedsReview] = useState(initial.status !== "ACTIVE");
  const [latest, setLatest] = useState<SchemaVersion>();

  const valid = registry.isSuccess && schemaValid(fields, registry.data);

  const original = useMemo(() => snapshotDraft(base), [base]);
  const changes = schemaChanges(original, fields);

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
      setLatest(await readActive());
      await registry.refetch();
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(t("refreshFailed"));
      }
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  async function save() {
    if (!canActivate || !confirming || lock.current) {
      return;
    }
    lock.current = true;
    setPending(true);
    setConfirming(false);
    setFailure(undefined);
    try {
      const { data } = await callOperation(
        sdk,
        activate.call,
        submittedInput(
          activate.input,
          {
            version: base,
            form: {
              fields: fields.map((field) =>
                serializeField(
                  field,
                  original.find((item) => item.fieldId === field.fieldId),
                ),
              ),
            },
          },
          { needed: new Set(Object.keys(activate.input)) },
        ),
      );

      const result = schemaVersion.parse(data);
      if (result.id === base.id || result.status !== "ACTIVE" || result.version !== base.version + 1) {
        throw new Error("Unexpected activated version.");
      }
      onActivated(result.id);
    } catch (error) {
      if (!recoverSession(error)) {
        const status = error instanceof SdkRequestError ? error.status : 0;
        setNeedsReview(!refused.has(status));
        setFailure(activate.onError[String(status)] ?? activate.onError["default"] ?? failed);
      }
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="new-version-heading" className="min-w-0 space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h3 id="new-version-heading" className="font-semibold">
            {title}
          </h3>
          <p className="text-sm text-muted-foreground">{t("basedOn", { version: base.version })}</p>
        </div>
        {changed && <Badge variant="warning">{t("unsaved")}</Badge>}
      </header>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>{failed}</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      {needsReview && (
        <div className="space-y-3 rounded-lg border p-3">
          <p role="alert">{t("reviewLatest")}</p>
          <Button variant="outline" disabled={pending} onClick={() => void refresh()}>
            {pending ? t("refreshing") : t("refresh")}
          </Button>
          {latest && <SchemaSnapshot version={latest} />}
          {latest && (
            <>
              <div className="space-y-3">
                <h4 className="text-sm font-semibold">{t("changesFrom", { version: latest.version })}</h4>
                <SchemaChanges base={snapshotDraft(latest)} fields={fields} />
              </div>
              <p className="text-sm text-muted-foreground">{t("reconcile")}</p>
              <Button
                disabled={pending}
                onClick={() => {
                  setBase(latest);
                  setLatest(undefined);
                  setNeedsReview(false);
                  setFailure(undefined);
                }}
              >
                {t("useAsBase")}
              </Button>
            </>
          )}
        </div>
      )}
      <SchemaEditor fields={fields} base={original} registry={registry} disabled={pending} onChange={setFields} />
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <div className="min-w-0 text-sm text-muted-foreground">
          {t("summary", {
            added: changes.added.length,
            modified: changes.changed.length,
            removed: changes.removed.length,
          })}
        </div>
        <div className={panelActions}>
          <Button variant="outline" disabled={pending} onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button disabled={!canActivate} onClick={() => setConfirming(true)}>
            {pending ? t("working") : t("reviewChanges")}
          </Button>
        </div>
      </footer>
      <ResponsiveDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("reviewTitle")}
        description={t("changesFrom", { version: base.version })}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              {t("keepEditing")}
            </Button>
            <Button disabled={!canActivate} onClick={() => void save()}>
              {t("activate", { version: base.version + 1 })}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <SchemaChanges base={original} fields={fields} />
          <p className="flex items-start gap-2 rounded-md border bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t("reviewNote", { version: base.version + 1 })}
          </p>
        </div>
      </ResponsiveDialog>
    </section>
  );
}
