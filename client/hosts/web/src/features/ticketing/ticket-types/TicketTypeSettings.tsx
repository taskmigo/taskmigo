"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@taskmigo/ui/AlertDialog";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, FormSelectTrigger, LockedInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useSDK } from "@taskmigo/sdk-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { panel, panelActions, panelGrid } from "../panel";
import { TicketTypeAppearanceForm } from "./TicketTypeAppearanceForm";
import {
  typeMutationFailure,
  typeStatus,
  typeUpdate,
  type ManagedTicketType,
  type TypeStatus,
} from "./ticket-type-management-model";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

const statusValues = ["ACTIVE", "RETIRED"] satisfies TypeStatus[];

export function TicketTypeSettings({ initial }: { initial: ManagedTicketType }) {
  const t = useTranslations("ticketTypes.settings");
  const names = useTranslations("ticketTypes.statusName");
  const failures = useTranslations("ticketTypes.failure");
  const statuses = statusValues.map((value) => ({ value, label: names(value) }));
  const sdk = useSDK();
  const client = useQueryClient();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const [saved, setSaved] = useState(initial);
  const [name, setName] = useState(initial.name);
  const [status, setStatus] = useState(initial.status);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [confirmed, setConfirmed] = useState(false);
  const patch = typeUpdate(saved, name, status);
  const changed = Object.keys(patch).length > 0;
  const valid = !!name.trim() && changed && !saving;
  useWarnBeforeLeaving(() => changed);

  function clearFeedback() {
    setFailure(undefined);
    setConfirmed(false);
  }

  async function persist() {
    if (!valid) {
      return;
    }
    setSaving(true);
    setConfirming(false);
    clearFeedback();
    try {
      const updated = unwrapSdkResult(await sdk.ticketTypes.update({ id: saved.id, patch })).data;
      if (updated.id !== saved.id || updated.key !== saved.key) {
        throw new Error("Unexpected Ticket Type identity.");
      }
      setSaved(updated);
      setName(updated.name);
      setStatus(updated.status);
      setConfirmed(true);
      void client.invalidateQueries({ queryKey: ["ticketTypes", saved.id], exact: true });
      void client.invalidateQueries({ queryKey: ["ticketTypes"], exact: true });
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(errorText(error, failures(typeMutationFailure(error))));
      }
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || confirming) {
      return;
    }
    if (saved.status === "ACTIVE" && status === "RETIRED") {
      setConfirming(true);
    } else {
      void persist();
    }
  }

  return (
    <div className={panelGrid}>
      <form className={`space-y-4 ${panel}`} aria-labelledby="type-properties" onSubmit={submit}>
        <h2 id="type-properties" className="font-semibold">
          {t("properties")}
        </h2>
        <div className="space-y-4">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="type-name">{t("name")}</Label>
            <FormInput
              id="type-name"
              value={name}
              required
              disabled={saving || confirming}
              onChange={(event) => {
                setName(event.target.value);
                clearFeedback();
              }}
            />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="type-status">{t("status")}</Label>
            <Select
              items={statuses}
              value={status}
              disabled={saving || confirming}
              onValueChange={(value) => {
                const parsed = typeStatus.safeParse(value);
                if (parsed.success) {
                  setStatus(parsed.data);
                  clearFeedback();
                }
              }}
            >
              <FormSelectTrigger id="type-status">
                <SelectValue />
              </FormSelectTrigger>
              <SelectContent>
                {statuses.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {saved.status === "RETIRED" && <p className="text-sm text-muted-foreground">{t("retiredNote")}</p>}
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="type-key">{t("key")}</Label>
            <LockedInput id="type-key" className="font-mono" value={saved.key} />
          </div>
        </div>
        {confirmed && (
          <p role="status" className="text-sm">
            {t("saved")}
          </p>
        )}
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{t("saveFailed")}</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        <div className={panelActions}>
          <Button
            variant="outline"
            disabled={!changed || saving}
            onClick={() => {
              setName(saved.name);
              setStatus(saved.status);
              clearFeedback();
            }}
          >
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={!valid}>
            {saving ? t("saving") : t("save")}
          </Button>
        </div>
      </form>
      <TicketTypeAppearanceForm type={saved} />
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("retireTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("retireConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("keepEditing")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void persist()}>
              {t("confirmRetirement")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
