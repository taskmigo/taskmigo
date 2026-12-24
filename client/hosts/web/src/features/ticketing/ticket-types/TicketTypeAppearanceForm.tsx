"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormSelectTrigger } from "@taskmigo/ui/Form";
import { isAppearanceColor } from "@taskmigo/ui/AppearanceColor";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { ColorPicker } from "@taskmigo/ui/ColorPicker";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { useQueryClient } from "@tanstack/react-query";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { type TicketType } from "#/features/ticketing/model.ts";
import { panel, panelActions } from "../panel";
import {
  defaultTicketTypeAppearance,
  isTicketTypeIcon,
  resolveTicketTypeAppearance,
  TicketTypeBadge,
  TicketTypeGlyph,
  ticketTypeIcons,
  type TicketTypeIcon,
} from "./TicketTypeBadge";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

function IconOption({ icon, label }: { icon: TicketTypeIcon; label: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <TicketTypeGlyph icon={icon} />
      <span className="truncate">{label}</span>
    </span>
  );
}

export function TicketTypeAppearanceForm({ type }: { type: TicketType }) {
  const t = useTranslations("ticketTypes.appearance");
  const icons = useTranslations("ticketTypes.icons");
  const sdk = useSDK();
  const client = useQueryClient();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const [saved, setSaved] = useState(() => resolveTicketTypeAppearance(type));
  const [color, setColor] = useState(saved.color);
  const [icon, setIcon] = useState(saved.icon);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [confirmed, setConfirmed] = useState(false);
  const valid = isAppearanceColor(color);
  const changed = color !== saved.color || icon !== saved.icon;
  useWarnBeforeLeaving(() => changed);

  function clearFeedback() {
    setFailure(undefined);
    setConfirmed(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || !changed || saving) {
      return;
    }
    setSaving(true);
    clearFeedback();
    try {
      const updated = unwrapSdkResult(
        await sdk.ticketTypes.update({
          id: type.id,
          patch: {
            ...(color === saved.color ? {} : { color }),
            ...(icon === saved.icon ? {} : { icon }),
          },
        }),
      ).data;

      if (!isAppearanceColor(updated.color ?? undefined) || !isTicketTypeIcon(updated.icon)) {
        throw new Error("The server returned unexpected appearance metadata.");
      }
      const appearance = resolveTicketTypeAppearance(updated);
      setSaved(appearance);
      setColor(appearance.color);
      setIcon(appearance.icon);
      setConfirmed(true);
      void client.invalidateQueries({ queryKey: ["ticketTypes", type.id], exact: true });
      void client.invalidateQueries({ queryKey: ["ticketTypes"], exact: true });
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(errorText(error) ?? t("failed"));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={`space-y-4 ${panel}`} aria-labelledby="type-appearance" onSubmit={submit}>
      <h2 id="type-appearance" className="font-semibold">
        {t("title")}
      </h2>
      <div className="space-y-4">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="appearance-color">{t("color")}</Label>
          <ColorPicker
            id="appearance-color"
            value={color}
            disabled={saving}
            preview={<TicketTypeBadge type={{ name: type.name, color, icon }} />}
            onChange={(value) => {
              setColor(value);
              clearFeedback();
            }}
          />
          {!valid && <p className="text-xs text-destructive">{t("invalidColor")}</p>}
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="appearance-icon">{t("icon")}</Label>
          <Select
            items={ticketTypeIcons.map((value) => ({ value, label: icons(value) }))}
            value={icon}
            disabled={saving}
            onValueChange={(value) => {
              if (value && isTicketTypeIcon(value)) {
                setIcon(value);
                clearFeedback();
              }
            }}
          >
            <FormSelectTrigger id="appearance-icon">
              <SelectValue>
                <IconOption icon={icon} label={icons(icon)} />
              </SelectValue>
            </FormSelectTrigger>
            <SelectContent>
              {ticketTypeIcons.map((option) => (
                <SelectItem key={option} value={option}>
                  <IconOption icon={option} label={icons(option)} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex min-w-0 items-center justify-between gap-3 border-t pt-4">
        <span className="text-sm text-muted-foreground">{t("preview")}</span>
        <TicketTypeBadge type={{ name: type.name, color, icon }} />
      </div>
      {confirmed && (
        <p role="status" className="text-sm">
          {t("saved")}
        </p>
      )}
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>{t("failed")}</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      <div className={panelActions}>
        <Button
          variant="outline"
          disabled={
            saving || (color === defaultTicketTypeAppearance.color && icon === defaultTicketTypeAppearance.icon)
          }
          onClick={() => {
            setColor(defaultTicketTypeAppearance.color);
            setIcon(defaultTicketTypeAppearance.icon);
            clearFeedback();
          }}
        >
          {t("reset")}
        </Button>
        <Button type="submit" disabled={!valid || !changed || saving}>
          {saving ? t("saving") : t("save")}
        </Button>
      </div>
    </form>
  );
}
