"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import type { TemplateVersion } from "@taskmigo/protocol";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs, type DialogControl } from "@taskmigo/ui/Dialogs";
import { hasDateTime } from "#/features/ticketing/tickets/ticket-form-values.ts";
import { FormTimeZoneContext, useFormTimeZone, type FormTimeZone } from "#/features/account/time-zone/use-time-zone.ts";
import { useTicketFields } from "#/features/ticketing/ticket-fields/ticket-field-queries.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { TicketTemplateEditor } from "./TicketTemplateEditor";
import { TicketTemplateSnapshot } from "./TicketTemplateSnapshot";
import { TemplateChangeSummary } from "./TemplateChangeSummary";
import { panelActions } from "../panel";
import { ResponsiveDialog } from "#/features/shared/ResponsiveDialog.tsx";
import {
  draftFromSnapshot,
  serializeField,
  templateChanges,
  templateValid,
  type TemplateDraftField,
} from "./ticket-template-management-model";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";

const snapshotDraft = (version: TemplateVersion) => version.fields.map((field) => draftFromSnapshot(field));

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
  const t = useTranslations("ticketTypes.activation");
  const readOnly = useReadOnlyWork();
  const { open } = useDialogs();
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const registry = useTicketFields();
  const lock = useRef(false);
  const [base, setBase] = useState(initial);
  const [fields, setFields] = useState(() => snapshotDraft(initial));
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [needsReview, setNeedsReview] = useState(initial.status !== "ACTIVE");
  const [latest, setLatest] = useState<TemplateVersion>();

  const timeZone = useFormTimeZone(hasDateTime(fields));

  const valid = registry.isSuccess && templateValid(fields, registry.data.data);

  const original = useMemo(() => snapshotDraft(base), [base]);
  const changes = templateChanges(original, fields);

  const changed = changes.added.length + changes.removed.length + changes.changed.length > 0;
  useWarnBeforeLeaving(() => changed);
  const canActivate = valid && changed && !needsReview && !pending && !readOnly;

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
        setFailure(errorText(error, t("refreshFailed")));
      }
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  async function activate() {
    if (!canActivate || lock.current) {
      return;
    }
    lock.current = true;
    setPending(true);
    setFailure(undefined);
    try {
      const result = unwrapSdkResult(
        await sdk.ticketTypes.createTemplate({
          id: ticketTypeId,
          expectedTemplateVersionId: base.id,
          fields: fields.map((field) =>
            serializeField(
              field,
              original.find((item) => item.fieldId === field.fieldId),
            ),
          ),
        }),
      ).data;

      if (result.id === base.id || result.status !== "ACTIVE" || result.version !== base.version + 1) {
        throw new Error("Unexpected activated Template.");
      }
      onActivated(result.id);
    } catch (error) {
      if (!recoverSession(error)) {
        if (error instanceof SdkRequestError && error.status === 403) {
          setFailure(errorText(error, t("forbidden")));
        } else if (error instanceof SdkRequestError && (error.status === 400 || error.status === 422)) {
          setFailure(errorText(error, t("rejected")));
        } else {
          setNeedsReview(true);

          setFailure(
            errorText(
              error,
              error instanceof SdkRequestError && error.status === 409 ? t("conflict") : t("unconfirmed"),
            ),
          );
        }
      }
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  async function review() {
    if (await open(TemplateReview, { version: base.version, base: original, fields, timeZone })) {
      await activate();
    }
  }

  return (
    <FormTimeZoneContext value={timeZone}>
      <section aria-labelledby="template-activation-heading" className="min-w-0 space-y-4">
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <h3 id="template-activation-heading" className="font-semibold">
              {t("createVersion")}
            </h3>
            <p className="text-sm text-muted-foreground">{t("basedOn", { version: base.version })}</p>
          </div>
          {changed && <Badge variant="warning">{t("unsaved")}</Badge>}
        </header>
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{t("failed")}</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        {needsReview && (
          <div className="space-y-3 rounded-lg border p-3">
            <p role="alert">{t("reviewLatest")}</p>
            <Button variant="outline" disabled={pending} onClick={() => void refresh()}>
              {pending ? t("refreshing") : t("refresh")}
            </Button>
            {latest && <TicketTemplateSnapshot template={latest} />}
            {latest && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold">{t("changesFrom", { version: latest.version })}</h4>
                  <TemplateChangeSummary base={snapshotDraft(latest)} fields={fields} />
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
        <TicketTemplateEditor
          fields={fields}
          base={original}
          registry={registry}
          disabled={pending}
          onChange={setFields}
        />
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
            <Button disabled={!canActivate} onClick={() => void review()}>
              {pending ? t("working") : t("reviewChanges")}
            </Button>
          </div>
        </footer>
      </section>
    </FormTimeZoneContext>
  );
}

/** Lists what the new version changes. Resolves to `true` when it should be activated. */
function TemplateReview({
  version,
  base,
  fields,
  timeZone,
  dialog,
}: {
  /** The version that the changes are compared with. */
  version: number;
  base: readonly TemplateDraftField[];
  fields: readonly TemplateDraftField[];
  /** The limits read as they were entered. */
  timeZone: FormTimeZone;
  dialog: DialogControl<true>;
}) {
  const t = useTranslations("ticketTypes.activation");

  return (
    <ResponsiveDialog
      dialog={dialog}
      title={t("reviewTitle")}
      description={t("changesFrom", { version })}
      footer={
        <>
          <Button variant="outline" onClick={() => dialog.close()}>
            {t("keepEditing")}
          </Button>
          <Button onClick={() => dialog.close(true)}>{t("activate", { version: version + 1 })}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormTimeZoneContext value={timeZone}>
          <TemplateChangeSummary base={base} fields={fields} />
        </FormTimeZoneContext>
        <p className="flex items-start gap-2 rounded-md border bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t("reviewNote", { version: version + 1 })}
        </p>
      </div>
    </ResponsiveDialog>
  );
}
